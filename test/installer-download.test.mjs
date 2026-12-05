import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {INSTALLERS,RELEASE_VERSION,ROOT} from '../src/config.mjs';

test('packaged homepage serves every installer from the local release cache when bundled installers are absent',async t=>{
  const data=fs.mkdtempSync(path.join(os.tmpdir(),'video-installer-download-'));
  // Isolate the source root so real release artifacts cannot mask the redirect.
  const isolated=path.join(data,'app');
  for(const folder of ['src','scripts'])fs.cpSync(path.join(ROOT,folder),path.join(isolated,folder),{recursive:true});
  fs.symlinkSync(path.join(ROOT,'node_modules'),path.join(isolated,'node_modules'),process.platform==='win32'?'junction':'dir');
  const {createApplication}=await import(pathToFileURL(path.join(isolated,'src/server.mjs')).href);
  const cache=path.join(data,'releases',RELEASE_VERSION,'installers');fs.mkdirSync(cache,{recursive:true});
  const previous=process.env.VIDEO_SAVER_DOWNLOADS;
  process.env.VIDEO_SAVER_DOWNLOADS=path.join(data,'empty-bundled-downloads');
  const app=await createApplication({data,appPort:0,proxyPort:0,networkStatus:()=>({enabled:false})});
  t.after(async()=>{await app.close();if(previous===undefined)delete process.env.VIDEO_SAVER_DOWNLOADS;else process.env.VIDEO_SAVER_DOWNLOADS=previous;fs.rmSync(data,{recursive:true,force:true});});
  const get=requestPath=>new Promise((resolve,reject)=>http.get({host:'127.0.0.1',port:app.app.address().port,path:requestPath,headers:{Host:'127.0.0.1:0'}},response=>{
    const chunks=[];response.on('data',chunk=>chunks.push(chunk));response.on('end',()=>resolve({status:response.statusCode,headers:response.headers,body:Buffer.concat(chunks)}));
  }).on('error',reject));
  for(const [platform,filename]of Object.entries(INSTALLERS)){
    const expected=Buffer.from('installer bytes for '+platform);fs.writeFileSync(path.join(cache,filename),expected);
    const result=await get('/downloads/'+platform);
    assert.equal(result.status,200);assert.deepEqual(result.body,expected);
    assert.equal(Number(result.headers['content-length']),expected.length);
    assert.match(result.headers['content-disposition'],new RegExp(encodeURIComponent(filename)));
  }
  assert.equal((await get('/downloads/session-token')).status,404);
  for(const [platform,filename]of Object.entries(INSTALLERS)){
    fs.unlinkSync(path.join(cache,filename));
    const result=await get('/downloads/'+platform);
    assert.equal(result.status,302);
    assert.equal(result.headers.location,`https://github.com/shanewei520/video-saver/releases/download/v${RELEASE_VERSION}/${encodeURIComponent(filename)}`);
  }
});
