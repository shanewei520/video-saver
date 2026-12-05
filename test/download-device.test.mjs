import test from 'node:test';
import assert from 'node:assert/strict';
import {detectDownloadDevice} from '../public/download-device.js';
const mac={userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',platform:'MacIntel',maxTouchPoints:0};
test('Mac Intel UA alone never misclassifies Apple Silicon; Client Hints chooses the CPU',async()=>{
 for(const [hint,expected]of [['arm','mac-arm64'],['x86','mac-x64']]){
  const nav={...mac,userAgentData:{platform:'macOS',getHighEntropyValues:async()=>({architecture:hint})}};
  assert.equal((await detectDownloadDevice(nav)).key,expected);
 }
});
test('Safari GPU hints choose Apple or Intel, while hidden hints use the runnable universal Mac build',async()=>{
 assert.equal((await detectDownloadDevice(mac,()=> 'Apple M4')).key,'mac-arm64');
 assert.equal((await detectDownloadDevice(mac,()=> 'Intel Iris Plus')).key,'mac-x64');
 assert.equal((await detectDownloadDevice(mac)).key,'mac-universal');
 assert.equal((await detectDownloadDevice({...mac,userAgentData:{getHighEntropyValues:async()=>{throw Error('blocked');}}})).key,'mac-universal');
});
test('Windows gets its installer; iPad and unsupported systems are not assigned a Mac installer',async()=>{
 assert.equal((await detectDownloadDevice({userAgent:'Windows NT 10.0; Win64; x64',platform:'Win32'})).key,'windows-x64');
 assert.equal((await detectDownloadDevice({...mac,maxTouchPoints:5})).key,null);
 assert.equal((await detectDownloadDevice({userAgent:'Linux',platform:'Linux'})).key,null);
});
