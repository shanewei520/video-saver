import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {probeBackend,dashboardTarget,localAccessPermission} from '../public/backend-connect.js';
import {renderConnectionPage} from '../scripts/site-connection.mjs';

function imageFactory(works) {
  return ()=>({removeAttribute(){},set src(value){queueMicrotask(()=>works?this.onload?.():this.onerror?.());}});
}
test('connection checks reject failed and timed out requests and accept a decoded app image',async()=>{
  assert.equal(await probeBackend(()=>{throw new TypeError('blocked');}),false);
  assert.equal(await probeBackend(imageFactory(false)),false);
  assert.equal(await probeBackend(()=>({removeAttribute(){}}),5),false);
  assert.equal(await probeBackend(imageFactory(true)),true);
});

function connectionFixture(outcomes,permissionStatus) {
  const nodes=new Map(),navigations=[];
  for(const id of ['connection-accent','connection-title','connection-status','connection-help','connection-retry','connection-download','connection-manual'])nodes.set(id,{hidden:false,disabled:false,textContent:'',addEventListener(type,fn){this[type]=fn;}});
  const context=vm.createContext({queueMicrotask,setTimeout,clearTimeout,console,
    detectDownloadDevice:async()=>({os:'mac',key:'mac-universal'}),
    Image:class {removeAttribute(){} set src(value){const next=outcomes.shift();queueMicrotask(()=>next instanceof Error?this.onerror?.():this.onload?.());}},
    document:{getElementById:id=>nodes.get(id),querySelectorAll:()=>[],querySelector:()=>({getAttribute:()=>'/installer'}),body:{dataset:{},setAttribute(){},removeAttribute(){}}},
    navigator:{userAgent:'Mac',platform:'MacIntel',permissions:permissionStatus?{query:async()=>permissionStatus}:undefined},window:{addEventListener(){}},
    location:{hash:'#tools',replace:url=>navigations.push(url)},
  });
  vm.runInContext(fs.readFileSync(new URL('../public/backend-connect.js',import.meta.url),'utf8').replace(/^import.*\n/,'').replaceAll('export ',''),context);
  return {nodes,navigations,tick:()=>new Promise(r=>setImmediate(r))};
}

test('a stopped app stays on the guide; retry after launch goes straight to the requested dashboard section',async()=>{
  const fixture=connectionFixture([new Error('offline'),{type:'opaque'}]);await fixture.tick();
  assert.equal(fixture.navigations.length,0);
  assert.equal(fixture.nodes.get('connection-help').hidden,false);
  assert.equal(fixture.nodes.get('connection-retry').textContent,'已启动，重新连接');
  await fixture.nodes.get('connection-retry').click();
  assert.deepEqual(fixture.navigations,['http://127.0.0.1:19865/dashboard#tools']);
});

test('an already running app enters dashboard automatically',async()=>{
  const fixture=connectionFixture([{type:'opaque'}]);await fixture.tick();
  assert.deepEqual(fixture.navigations,['http://127.0.0.1:19865/dashboard#tools']);
});

test('static connection page embeds its assets and never accepts an external redirect destination',()=>{
  const html=renderConnectionPage(name=>'https://example.com/'+name);
  assert(!html.includes('src="/'));
  assert(!html.includes('href="/'));
  assert(html.includes('https://example.com/video-saver-'));
  assert(html.includes('已启动，重新连接'));
  assert.equal(dashboardTarget('#tools'),'http://127.0.0.1:19865/dashboard#tools');
  assert.equal(dashboardTarget('#https://evil.example'),'http://127.0.0.1:19865/dashboard');
});

test('browser permission states remain distinct from an app that has not started',async()=>{
 for(const state of ['granted','prompt','denied'])assert.equal(await localAccessPermission({permissions:{query:async()=>({state})}}),state);
 assert.equal(await localAccessPermission({}),'unknown');
});

test('granting browser access reconnects automatically without a second button click',async()=>{
 const permission={state:'prompt',addEventListener(type,fn){this[type]=fn;}};
 const fixture=connectionFixture([new Error('blocked'),{type:'opaque'}],permission);await fixture.tick();
 assert.equal(fixture.nodes.get('connection-title').textContent,'安装桌面应用后');
 permission.state='granted';await permission.change();await fixture.tick();
 assert.deepEqual(fixture.navigations,['http://127.0.0.1:19865/dashboard#tools']);
});
