import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Writable } from 'node:stream';
import { keystream, xorPrefix } from '../src/isaac64.mjs';
import { normalizeFeed, mediaURL, safeFilename, qualityURL } from '../src/media.mjs';
import { MP4Decoder, saveVideo, publicAddress } from '../src/download.mjs';

// Independently generated from Tencent's public decrypt-video-core/1.3.0
// wasm_video_decode.wasm, WxIsaac64(seed).generate(131072). Full-buffer SHA-256.
const vectors=[
  ['0','e1662af3b7e59867c919ad19055fc8cecea2b154d37e1459b2f96d1da14cef1f'],
  ['1','39d98f5b25cc52f0996f7ef9e1022156cb029901be6a11ebbdd7469c6ffd5839'],
  ['1234567890123456789','7a760c59b0fddef2c9d212bdca8671b9f293e3a1b0a4e39699a6cb1f5d363572'],
  ['18446744073709551615','5afbffd76305e81467f97c6370fa07916e9b197611bf5c357a854eb92a6354a1'],
];
for(const [seed,hash] of vectors)test(`ISAAC64 matches Tencent WASM vector ${seed}`,()=>{
  assert.equal(crypto.createHash('sha256').update(keystream(seed)).digest('hex'),hash);
});
test('rejects invalid and out-of-range seeds',()=>{
  for(const key of ['-1','12.3','18446744073709551616','abc'])assert.throws(()=>keystream(key,8));
});
const plain=Buffer.concat([Buffer.from('000000186674797069736f6d0000020069736f6d69736f326d703431','hex'),Buffer.alloc(150001,0x71)]);
const rawFeed={id:'clip-1',title:'演示视频',url:'https://finder.video.qq.com/a?encfilekey=abc',key:'1234567890123456789',specs:[{fileFormat:'hd',width:1920,height:1080}]};
test('stream decoding handles split header, arbitrary chunks and unencrypted tail',async()=>{
  const encrypted=xorPrefix(Buffer.from(plain),0,keystream(rawFeed.key));
  const chunks=[encrypted.subarray(0,1),encrypted.subarray(1,3),encrypted.subarray(3,17),encrypted.subarray(17,131071),encrypted.subarray(131071)];
  const output=[];
  await pipeline(Readable.from(chunks),new MP4Decoder(rawFeed.key,131072),new Writable({write(chunk,_encoding,cb){output.push(chunk);cb();}}));
  assert.deepEqual(Buffer.concat(output),plain);
});
test('already playable MP4 stays byte-for-byte intact even when metadata has a key',async()=>{
  const out=[];await pipeline(Readable.from([plain]),new MP4Decoder('1',131072),new Writable({write(c,_e,cb){out.push(c);cb();}}));assert.deepEqual(Buffer.concat(out),plain);
});
test('decoding fails for wrong keys and non-MP4 responses',async()=>{
  await assert.rejects(pipeline(Readable.from([Buffer.from('<html>server error</html>')]),new MP4Decoder('1',131072),new Writable({write(_c,_e,cb){cb();}})),/校验失败/);
});
test('media validation upgrades known HTTP CDN metadata and preserves uint64 digits',()=>{
  const feed=normalizeFeed({...rawFeed,url:'http://finder.video.qq.com/a?token=x',key:'18446744073709551615'});
  assert.equal(feed.key,'18446744073709551615');assert.equal(new URL(feed.url).protocol,'https:');
  assert.throws(()=>normalizeFeed({...rawFeed,key:Number('18446744073709551615')}));
  assert.equal(qualityURL(feed,'hd').searchParams.get('X-snsvideoflag'),'hd');
  assert.throws(()=>qualityURL(feed,'not-provided'));
});
test('rejects arbitrary destinations, credentials and private DNS addresses',()=>{
  for(const value of ['https://evil.example/video','https://video.qq.com.evil.example/a','https://user:pass@finder.video.qq.com/a','file:///etc/passwd','https://finder.video.qq.com:8443/a'])assert.throws(()=>mediaURL(value));
  for(const address of ['127.0.0.1','10.1.2.3','169.254.169.254','192.168.1.1','::1','::ffff:127.0.0.1','fc00::1'])assert.equal(publicAddress(address),false,address);
  assert.equal(publicAddress('1.1.1.1'),true);
});
test('file names cannot escape the download directory or exceed filesystem byte limit',()=>{
  const name=safeFilename('../'+('中文'.repeat(200))+' /\0', '../../clip','超清'.repeat(40));
  assert.equal(path.basename(name),name);assert.ok(Buffer.byteLength(name)<=220);assert.ok(name.endsWith('.mp4'));
});
test('save writes real bytes, preserves existing files, cleans partial failures',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'channels-save-test-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const feed=normalizeFeed(rawFeed);
  const open=async()=>{const s=Readable.from([plain]);s.headers={'content-length':String(plain.length)};return s;};
  const a={id:'a',bytes:0},b={id:'b',bytes:0};
  await saveVideo(feed,'',a,dir,open);await saveVideo(feed,'',b,dir,open);
  assert.equal(a.status,'done');assert.equal(b.status,'done');assert.notEqual(a.filename,b.filename);assert.deepEqual(fs.readFileSync(path.join(dir,a.filename)),plain);
  const failed={id:'failed',bytes:0};
  await saveVideo(feed,'',failed,dir,async()=>{const s=Readable.from([Buffer.from('not a video file')]);s.headers={};return s;});
  assert.equal(failed.status,'failed');assert.equal(fs.readdirSync(dir).some(f=>f.endsWith('.part')),false);
  const truncated={id:'short',bytes:0};
  await saveVideo(feed,'',truncated,dir,async()=>{const s=Readable.from([plain]);s.headers={'content-length':String(plain.length+1)};return s;});
  assert.equal(truncated.status,'failed');assert.equal(fs.readdirSync(dir).length,2);
});
