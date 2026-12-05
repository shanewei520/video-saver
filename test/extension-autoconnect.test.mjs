import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const window={};
vm.runInNewContext(fs.readFileSync(new URL('../public/extension-autoconnect.js',import.meta.url),'utf8'),{window});
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('a newly installed extension connects without copying a code and polling cannot repeat it',async()=>{
  let installed=false,calls=0;
  const connection=window.createExtensionAutoConnect({available:()=>installed,connect:async()=>{calls++;}});
  connection.observe(false);await flush();assert.equal(calls,0);
  installed=true;connection.observe(false);connection.observe(false);await flush();assert.equal(calls,1);
  connection.observe(true);connection.observe(false);await flush();assert.equal(calls,1);
});

test('an existing pairing is preserved and a failed automatic connection does not retry in a loop',async()=>{
  let calls=0;
  const connection=window.createExtensionAutoConnect({available:()=>true,connect:async()=>{calls++;throw new Error('extension not responding');}});
  connection.observe(true);await flush();assert.equal(calls,0);
  connection.observe(false);await flush();assert.equal(calls,1);
  connection.observe(false);await flush();assert.equal(calls,1);
});

test('disconnecting prevents a later extension-ready event from reconnecting automatically',async()=>{
  let calls=0;
  const connection=window.createExtensionAutoConnect({available:()=>true,connect:()=>calls++});
  connection.stop();connection.observe(false);await flush();assert.equal(calls,0);
});
