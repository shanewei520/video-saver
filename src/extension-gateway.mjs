import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const equal=(a,b)=>{const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&x.length>0&&crypto.timingSafeEqual(x,y);};
export function createExtensionGateway(directory) {
  const file=path.join(directory,'extensions.json');
  let registered=[];
  try{registered=JSON.parse(fs.readFileSync(file,'utf8')).filter(x=>/^[a-p]{32}$/.test(x.id)&&/^[a-f0-9]{48}$/.test(x.token));}catch{}
  let code=null,expires=0,attempts=0,lastSeen=0;
  const save=()=>{fs.writeFileSync(file+'.tmp',JSON.stringify(registered,null,2),{mode:0o600});fs.renameSync(file+'.tmp',file);};
  return {
    createCode(){code=crypto.randomBytes(6).toString('hex').toUpperCase();expires=Date.now()+300000;attempts=0;return {code,expiresAt:expires};},
    pair(payload,origin){
      if(!/^[a-p]{32}$/.test(String(payload.id))||(origin&&origin!==`chrome-extension://${payload.id}`))throw new Error('插件身份无效');
      if(++attempts>10||Date.now()>expires||!equal(String(payload.code||'').replace(/\s/g,'').toUpperCase(),code))throw new Error('连接码无效或已过期，请从后台重新生成');
      const entry={id:payload.id,token:crypto.randomBytes(24).toString('hex'),pairedAt:new Date().toISOString()};
      registered=registered.filter(x=>x.id!==entry.id);registered.push(entry);code=null;expires=0;save();lastSeen=Date.now();
      return {token:entry.token,platform:'xiaohongshu'};
    },
    authorize(request){
      const id=String(request.headers['x-extension-id']||'');
      if(request.headers.origin&&request.headers.origin!==`chrome-extension://${id}`)return false;
      const entry=registered.find(x=>x.id===id);
      if(!entry||!equal(request.headers['x-extension-token'],entry.token))return false;
      lastSeen=Date.now();return true;
    },
    status(){return {paired:registered.length>0,count:registered.length,lastSeen,connected:lastSeen>0&&Date.now()-lastSeen<30000};},
    revoke(){registered=[];save();lastSeen=0;return {ok:true};}
  };
}
