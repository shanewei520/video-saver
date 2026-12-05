import path from 'node:path';

export function mediaURL(value, platform='wechat') {
  const u=new URL(value);
  const h=u.hostname.toLowerCase();
  if(u.protocol!=='https:' || u.username || u.password || (u.port && u.port!=='443') ||
    !(platform==='xiaohongshu'?['xhscdn.com']:['video.qq.com','tc.qq.com']).some(base=>h===base || h.endsWith(`.${base}`))) {
    throw new Error(platform==='xiaohongshu'?'仅接受小红书视频 CDN 的 HTTPS 地址':'仅接受腾讯视频 CDN 的 HTTPS 地址');
  }
  return u;
}

export function safeFilename(title, id, quality='') {
  const clean=s=>String(s||'').normalize('NFC').replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g,'_').replace(/^\.+|[. ]+$/g,'').trim();
  const name=Array.from(clean(title)||'视频号视频').slice(0,60).join('');
  const suffix=`_${clean(id).slice(-16)||'video'}${quality?'_'+clean(quality).slice(0,24):''}.mp4`;
  let stem=name;
  while(Buffer.byteLength(stem+suffix)>220)stem=Array.from(stem).slice(0,-1).join('');
  return stem+suffix;
}

export function normalizeStats(raw) {
  const count=value=>{
    if(typeof value==='number')return Number.isSafeInteger(value)&&value>=0?value:null;
    if(typeof value!=='string')return null;
    const text=value.trim().replace(/,/g,'');
    if(/^\d{1,15}$/.test(text)){const n=Number(text);return Number.isSafeInteger(n)?n:null;}
    if(/^\d{1,6}(?:\.\d{1,2})?[万亿千wWkK]\+?$/.test(text))return text.replace(/[wW]/,'万').replace(/[kK]/,'千');
    return null;
  };
  return Object.fromEntries(['likes','shares','comments'].map(key=>[key,count(raw?.[key])]));
}

export function normalizeFeed(raw) {
  if(!raw || typeof raw!=='object') throw new Error('视频信息为空');
  const platform=raw.platform||'wechat';
  if(!['wechat','xiaohongshu'].includes(platform))throw new Error('不支持的平台');
  const source=new URL(String(raw.url||''));
  // Some Channels metadata advertises HTTP CDN URLs; download over HTTPS.
  if(source.protocol==='http:')source.protocol='https:';
  const url=mediaURL(source,platform);
  const key=String(raw.key??'');
  if(key && (!/^\d{1,20}$/.test(key) || BigInt(key)>0xffffffffffffffffn)) throw new Error('视频解码参数无效');
  if(typeof raw.key==='number' && !Number.isSafeInteger(raw.key)) throw new Error('解码参数精度已丢失，请重新打开视频页面');
  const encLimit=Number(raw.encLimit??131072);
  if(!Number.isInteger(encLimit) || encLimit<0 || encLimit>2097152) throw new Error('不支持此视频的加密范围');
  const variants={};
  const specs=(Array.isArray(raw.specs)?raw.specs:[]).slice(0,16).filter(x=>x && /^[\w.-]{1,64}$/.test(String(x.fileFormat||''))).map(x=>{
    if(platform==='xiaohongshu'&&x.url){const variant=new URL(x.url);if(variant.protocol==='http:')variant.protocol='https:';variants[String(x.fileFormat)]=mediaURL(variant,platform).href;}
    return {
    fileFormat:String(x.fileFormat),width:Math.max(0,Number(x.width)||0),height:Math.max(0,Number(x.height)||0),
    label:String(x.label||x.fileFormat).slice(0,80),
  };}).sort((a,b)=>b.width*b.height-a.width*a.height);
  let id=String(raw.id||url.searchParams.get('encfilekey')||'').slice(0,180);
  if(/^\d+$/.test(id))id=BigInt(id).toString();
  if(platform==='xiaohongshu')id='xhs:'+id.replace(/^xhs:/,'');
  return {id,platform,...(platform==='xiaohongshu'?{variants}:{}),
    title:String(raw.title||'视频号视频').slice(0,300),author:String(raw.author||'').slice(0,100),
    url:url.href,key:platform==='xiaohongshu'?'':key,encLimit:platform==='xiaohongshu'?0:encLimit,specs,stats:normalizeStats(raw.stats)};
}

export function qualityURL(feed, quality) {
  const url=mediaURL(feed.url,feed.platform);
  if(feed.platform==='xiaohongshu'){
    if(!quality||quality==='original')return url;
    if(!feed.specs.some(x=>x.fileFormat===quality)||!feed.variants?.[quality])throw new Error('该清晰度不在页面提供的列表中');
    return mediaURL(feed.variants[quality],feed.platform);
  }
  if(quality==='original') url.searchParams.set('X-snsvideoflag','original');
  else if(quality) {
    if(!feed.specs.some(x=>x.fileFormat===quality)) throw new Error('该清晰度不在页面提供的列表中');
    url.searchParams.set('X-snsvideoflag',quality);
  }
  return url;
}

export function publicFeed(feed) {
  const {url,key,variants,...safe}=feed;
  return safe;
}

export function insideDirectory(dir, name) {
  const candidate=path.resolve(dir,name);
  if(path.dirname(candidate)!==path.resolve(dir)) throw new Error('无效文件名');
  return candidate;
}
