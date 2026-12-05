import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createNetworkManager } from '../scripts/mac-setup.mjs';

function setup(t,{proxy=false,pac='(null)',enabled=false}={}) {
  const data=fs.mkdtempSync(path.join(os.tmpdir(),'channels-network-test-'));t.after(()=>fs.rmSync(data,{recursive:true,force:true}));
  const state={proxy,pac,enabled,changes:[]};
  const manager=createNetworkManager({data,service:()=> 'Fixture Wi-Fi',
    reader:command=>command==='-getautoproxyurl'?`URL: ${state.pac}\nEnabled: ${state.enabled?'Yes':'No'}`:`Enabled: ${state.proxy?'Yes':'No'}\nServer: 127.0.0.1\nPort: 7890`,
    writer:args=>{state.changes.push(args);if(args[0]==='-setautoproxyurl'){state.pac=args[2];state.enabled=true;}if(args[0]==='-setautoproxystate')state.enabled=args[2]==='on';}});
  return {state,manager,data};
}
test('existing Clash proxy is preserved without writing a backup or changing settings',t=>{
  const {state,manager,data}=setup(t,{proxy:true});assert.throws(()=>manager.enable(),/Clash/);assert.equal(state.changes.length,0);assert.equal(fs.existsSync(path.join(data,'network-backup.json')),false);
});
test('existing active PAC is preserved',t=>{
  const {manager,state}=setup(t,{pac:'http://existing.example/proxy.pac',enabled:true});assert.throws(()=>manager.enable(),/其他代理/);assert.equal(state.changes.length,0);
});
test('enable, repeated enable and restoration preserve the original disabled PAC',t=>{
  const {manager,state,data}=setup(t,{pac:'http://previous.example/proxy.pac'});
  manager.enable();assert.equal(manager.status().enabled,true);const changes=state.changes.length;manager.enable();assert.equal(state.changes.length,changes);
  assert.equal(manager.restore(),true);assert.equal(state.pac,'http://previous.example/proxy.pac');assert.equal(state.enabled,false);assert.equal(fs.existsSync(path.join(data,'network-backup.json')),false);assert.equal(manager.restore(),false);
});
test('restoration never overwrites a proxy changed by another app',t=>{
  const {manager,state,data}=setup(t);manager.enable();state.pac='http://new.example/pac';const changes=state.changes.length;assert.throws(()=>manager.restore(),/其他程序修改/);assert.equal(state.changes.length,changes);assert.equal(fs.existsSync(path.join(data,'network-backup.json')),true);
});
