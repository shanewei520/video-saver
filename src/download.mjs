import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { keystream, xorPrefix, isMP4 } from './isaac64.mjs';
import { mediaURL, qualityURL, safeFilename, insideDirectory } from './media.mjs';

const blocked=new net.BlockList();
for(const [address,prefix] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.168.0.0',16],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',3]]) blocked.addSubnet(address,prefix,'ipv4');
const globalV6=new net.BlockList();globalV6.addSubnet('2000::',3,'ipv6');
blocked.addSubnet('2001:db8::',32,'ipv6');
export function publicAddress(address) {
  const version=net.isIP(address);
  return version===4?!blocked.check(address,'ipv4'):version===6 && globalV6.check(address,'ipv6')&&!blocked.check(address,'ipv6');
}
export function lookup(host,options,callback) {
  dns.lookup(host,{all:true},(error,entries)=>{
    if(error)return callback(error);
    if(!entries.length || entries.some(x=>!publicAddress(x.address))) return callback(new Error('视频地址解析到了本地或保留网络，已拒绝'));
    if(options?.all)return callback(null,entries);
    callback(null,entries[0].address,entries[0].family);
  });
}
export function openMedia(url,signal,platform='wechat',hops=0) {
  const safe=mediaURL(url,platform);
  return new Promise((resolve,reject)=>{
    const req=https.get(safe,{lookup,signal,headers:{'User-Agent':'Mozilla/5.0','Referer':platform==='xiaohongshu'?'https://www.xiaohongshu.com/':'https://channels.weixin.qq.com/','Accept-Encoding':'identity'}},response=>{
      if([301,302,303,307,308].includes(response.statusCode)) {
        response.resume();
        if(hops>=3)return reject(new Error('视频地址重定向过多'));
        try{resolve(openMedia(new URL(response.headers.location,safe),signal,platform,hops+1));}catch(e){reject(e);}return;
      }
      if(response.statusCode!==200){response.resume();reject(new Error(`视频服务器返回 ${response.statusCode}，请重新打开视频后重试`));return;}
      if(response.headers['content-encoding'] && response.headers['content-encoding']!=='identity'){response.resume();reject(new Error('不支持压缩的视频响应'));return;}
      resolve(response);
    });
    req.setTimeout(30000,()=>req.destroy(new Error('视频服务器响应超时')));
    req.on('error',reject);
  });
}

export class MP4Decoder extends Transform {
  constructor(key,encLimit) {super();this.key=key;this.encLimit=encLimit;this.pending=[];this.pendingSize=0;this.offset=0;this.mask=null;this.ready=false;}
  _transform(chunk,encoding,callback) {
    try {
      if(!this.ready) {
        this.pending.push(chunk);this.pendingSize+=chunk.length;
        if(this.pendingSize<12)return callback();
        chunk=Buffer.concat(this.pending);this.pending=[];
        if(!isMP4(chunk)) {
          if(!this.key || !this.encLimit)throw new Error('未取得可用的解码参数，文件没有保存为 MP4');
          this.mask=keystream(this.key,this.encLimit);
          xorPrefix(chunk,0,this.mask);
          if(!isMP4(chunk))throw new Error('视频解码校验失败，请重新打开视频；此版本可能尚未适配');
        }
        this.ready=true;
      }else if(this.mask)xorPrefix(chunk,this.offset,this.mask);
      this.offset+=chunk.length;this.push(chunk);callback();
    }catch(e){callback(e);}
  }
  _flush(callback){callback(this.ready?null:new Error('下载内容过短，不是完整视频'));}
}

export async function saveVideo(feed,quality,job,directory,open=openMedia,externalSignal) {
  const timeout=AbortSignal.timeout(10*60*1000);
  const signal=externalSignal?AbortSignal.any([timeout,externalSignal]):timeout;
  let temporary;
  try {
    const response=await open(qualityURL(feed,quality),signal,feed.platform||'wechat');
    const expected=Number(response.headers['content-length']||0);
    if(!Number.isSafeInteger(expected) || expected<0 || expected>8*1024**3){response.destroy();throw new Error('视频文件大小超出支持范围（最大 8 GB）');}
    job.total=expected;job.status='downloading';
    fs.mkdirSync(directory,{recursive:true,mode:0o700});
    temporary=insideDirectory(directory,`.${job.id}.part`);
    const progress=new Transform({transform(chunk,encoding,callback){
      job.bytes+=chunk.length;
      if(job.bytes>8*1024**3)return callback(new Error('视频超过 8 GB，已停止下载'));
      callback(null,chunk);
    }});
    await pipeline(response,progress,new MP4Decoder(feed.key,feed.encLimit),fs.createWriteStream(temporary,{flags:'wx',mode:0o600}),{signal});
    if(expected && job.bytes!==expected)throw new Error('下载不完整，请重试');
    const base=safeFilename(feed.title,feed.id,quality);
    let filename=base;
    for(let i=0;;i++) {
      try{fs.linkSync(temporary,insideDirectory(directory,filename));break;}
      catch(e){if(e.code!=='EEXIST' || i>999)throw e;filename=base.replace(/\.mp4$/,`_${i+1}.mp4`);}
    }
    fs.unlinkSync(temporary);temporary=null;
    job.filename=filename;job.status='done';job.finishedAt=new Date().toISOString();
  } catch(e) {
    job.status='failed';
    job.error=e.name==='TimeoutError'?'下载超过十分钟，已停止':e.name==='AbortError'?'下载已停止':e.message.replace(/https?:\/\/\S+/g,'[视频地址]');
    job.finishedAt=new Date().toISOString();
  } finally {if(temporary)try{fs.unlinkSync(temporary);}catch{}}
  return job;
}
