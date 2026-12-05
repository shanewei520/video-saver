import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createWindowsNetworkManager} from '../scripts/windows-setup.mjs';

function fixture(t,initial={flags:9,server:'',bypass:'<local>',pac:''}) {
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'video-win-network-'));
 t.after(()=>fs.rmSync(data,{recursive:true,force:true}));
 const state={...initial},writes=[];
 const manager=createWindowsNetworkManager({data,reader:()=>({...state}),writer:value=>{writes.push(value);Object.assign(state,value);}});
 return {state,writes,manager,data};
}
test('Windows preserves manual proxies and foreign automatic proxies without writing',t=>{
 for(const initial of [{flags:3,server:'127.0.0.1:7890',bypass:'',pac:''},{flags:5,server:'',bypass:'',pac:'https://other.example/proxy.pac'}]){
  const {manager,writes,data}=fixture(t,initial);assert.throws(()=>manager.enable(),/其他代理/);assert.equal(writes.length,0);assert.equal(fs.readdirSync(data).length,0);
 }
});
test('Windows restores every original WinINet field including auto-detect flags',t=>{
 const original={flags:9,server:'inactive:1234',bypass:'<local>',pac:'https://inactive.example/pac'};
 const {manager,state,writes,data}=fixture(t,original);
 manager.enable();assert.equal(manager.status().enabled,true);assert.equal(state.flags,5);manager.enable();assert.equal(writes.length,1);
 assert.equal(manager.restore(),true);assert.deepEqual(state,original);assert.equal(fs.readdirSync(data).length,0);assert.equal(manager.restore(),false);
});
test('Windows keeps the backup and does not overwrite settings changed by another app',t=>{
 const {manager,state,writes,data}=fixture(t);manager.enable();state.server='other:1234';state.flags=3;
 assert.throws(()=>manager.restore(),/其他程序修改/);assert.equal(writes.length,1);assert.equal(fs.readdirSync(data).length,1);
});
test('Windows enable failure rolls back and verifies the previous settings',t=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'video-win-rollback-'));t.after(()=>fs.rmSync(data,{recursive:true,force:true}));
 const before={flags:9,server:'',bypass:'',pac:''};let state={...before},first=true;
 const manager=createWindowsNetworkManager({data,reader:()=>({...state}),writer:value=>{state={...value};if(first){first=false;throw new Error('notification failed');}}});
 assert.throws(()=>manager.enable(),/notification failed/);assert.deepEqual(state,before);assert.equal(fs.readdirSync(data).length,0);
});
