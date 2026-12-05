import https from 'node:https';
import crypto from 'node:crypto';
import { lookup } from './download.mjs';
import { normalizeFeed } from './media.mjs';

export function noteLink(value) {
  let url;
  try { url=new URL(String(value).trim()); } catch { throw new Error('请粘贴完整的小红书视频网址'); }
  if(url.protocol!=='https:'||url.username||url.password||(url.port&&url.port!=='443')||!['www.xiaohongshu.com','xiaohongshu.com'].includes(url.hostname))throw new Error('请使用 https://www.xiaohongshu.com 开头的笔记网址');
  const id=url.pathname.match(/^\/(?:explore|discovery\/item|red_video)\/([a-zA-Z0-9_-]{6,100})\/?$/)?.[1];
  if(!id)throw new Error('这个网址不是小红书笔记详情页');
  url.hostname='www.xiaohongshu.com';url.hash='';
  for(const key of [...url.searchParams.keys()])if(!['xsec_token','xsec_source'].includes(key))url.searchParams.delete(key);
  return {id,url:url.href};
}

// XHS serializes JavaScript undefined values into otherwise JSON state.
// Replace only unquoted tokens; never execute website scripts.
function stateJSON(text) {
  let output='',quoted=false,escaped=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(quoted){output+=ch;if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch==='"')quoted=false;continue;}
    if(ch==='"'){quoted=true;output+=ch;continue;}
    if(text.slice(i,i+9)==='undefined'&&!/[\w$]/.test(text[i-1]||'')&&!/[\w$]/.test(text[i+9]||'')){output+='null';i+=8;}else output+=ch;
  }
  return JSON.parse(output.replace(/;\s*$/,''));
}
export function feedFromHTML(html,id) {
  let state;
  for(const script of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){
    const match=script[1].match(/^\s*(?:window\.)?__(?:INITIAL_STATE|INITIAL_SSR_STATE)__\s*=\s*([\s\S]+?)\s*$/);
    if(match)try{state=stateJSON(match[1]);if(state?.note)break;}catch{}
  }
  const root=state?.note,entry=root?.noteDetailMap?.[id];
  const note=entry?.note??entry?.data?.note??(root?.noteData&&(root.noteData.noteId||root.noteData.id)===id?root.noteData:null);
  if(!note?.video)throw new Error('页面没有提供视频信息，请在已登录的小红书中打开');
  const variants=[],streams=note.video.media?.stream||note.video.stream||{};
  for(const codec of ['h264','h265','av1']){
    for(const [index,item]of (Array.isArray(streams[codec])?streams[codec]:[]).entries()){
      const url=item.masterUrl||item.master_url||item.url||item.backupUrls?.[0];
      if(!url||/\.m3u8(?:\?|$)/i.test(url))continue;
      try{normalizeFeed({id,platform:'xiaohongshu',url});variants.push({fileFormat:`${codec}-${index}`,url,width:Number(item.width)||0,height:Number(item.height)||0,label:[item.width&&item.height?`${item.width} × ${item.height}`:'平台画质',codec.toUpperCase()].join(' · ')});}catch{}
    }
    if(variants.length)break;
  }
  variants.sort((a,b)=>b.width*b.height-a.width*a.height);
  const url=variants[0]?.url||note.video.url;
  if(!url||/\.m3u8(?:\?|$)/i.test(url))throw new Error('这条笔记未提供可下载的 MP4 视频');
  const interaction=note.interactInfo||note.interact_info||{};
  return normalizeFeed({id,platform:'xiaohongshu',title:note.title||note.desc||'小红书视频',author:note.user?.nickname||note.user?.nickName||'',url,specs:variants,
    stats:{likes:interaction.likedCount??interaction.liked_count??null,shares:interaction.shareCount??interaction.share_count??null,comments:interaction.commentCount??interaction.comment_count??null}});
}

function pageRequest(url,signal,hops=0) {
  if(url.hostname!=='www.xiaohongshu.com'||url.protocol!=='https:'||url.username||url.password||url.port)throw new Error('页面跳转到了不支持的地址');
  return new Promise((resolve,reject)=>{
    const req=https.get(url,{lookup,signal,headers:{'User-Agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','Accept':'text/html','Accept-Encoding':'identity'}},res=>{
      if([301,302,303,307,308].includes(res.statusCode)){
        res.resume();if(hops>=3)return reject(new Error('页面跳转次数过多'));
        try{const next=new URL(res.headers.location,url);if(/^\/(?:login|website-login|404)/.test(next.pathname))throw new Error('小红书要求在浏览器中登录后查看');resolve(pageRequest(next,signal,hops+1));}catch(e){reject(e);}return;
      }
      if(res.statusCode!==200){res.resume();reject(new Error('小红书暂未提供页面，请在浏览器中打开'));return;}
      let size=0;const chunks=[];
      res.on('data',chunk=>{size+=chunk.length;if(size>5*1024*1024)res.destroy(new Error('页面内容过大'));else chunks.push(chunk);});
      res.on('end',()=>resolve(Buffer.concat(chunks).toString('utf8')));res.on('error',reject);
    });
    req.on('error',reject);
  });
}
export async function resolveNoteLink(value) {
  const {id,url}=noteLink(value);
  return feedFromHTML(await pageRequest(new URL(url),AbortSignal.timeout(12000)),id);
}

export function createLinkQueue({resolve=resolveNoteLink,onFeed}) {
  const tasks=new Map();
  const safe=t=>({id:t.id,noteId:t.noteId,status:t.status,error:t.error,jobId:t.jobId,createdAt:t.createdAt});
  function expire(){for(const t of tasks.values())if(['resolving','waiting_browser','opening'].includes(t.status)&&Date.now()-t.createdAt>180000){t.status='failed';t.error='等待小红书页面超时，请确认浏览器已登录、插件已连接，然后重试';}}
  return {
    create(value){
      const link=noteLink(value);expire();
      const previous=[...tasks.values()].find(t=>t.noteId===link.id&&['resolving','waiting_browser','opening'].includes(t.status));if(previous)return {...safe(previous),reused:true};
      if([...tasks.values()].filter(t=>['resolving','waiting_browser','opening'].includes(t.status)).length>=10)throw new Error('链接任务已满，请等待已有任务完成');
      const t={id:crypto.randomUUID(),noteId:link.id,url:link.url,status:'resolving',createdAt:Date.now()};tasks.set(t.id,t);
      while(tasks.size>40){const done=[...tasks.values()].find(x=>['done','failed'].includes(x.status));if(!done)break;tasks.delete(done.id);}
      Promise.resolve().then(()=>resolve(link.url)).then(feed=>{if(t.status!=='resolving')return;const job=onFeed(feed);t.status='done';t.jobId=job.id;}).catch(()=>{if(t.status==='resolving')t.status='waiting_browser';});
      return safe(t);
    },
    list(){expire();return [...tasks.values()].reverse().map(safe);},
    claim(owner){expire();const t=[...tasks.values()].find(t=>t.status==='waiting_browser');if(!t)return null;t.status='opening';t.owner=owner;return {id:t.id,noteId:t.noteId,url:t.url};},
    complete(owner,payload){
      expire();const t=tasks.get(String(payload.id));if(!t||t.owner!==owner||t.status!=='opening')throw new Error('链接任务已失效，请重新提交网址');
      if(payload.error){t.status='failed';t.error='浏览器未能打开视频，请确认小红书登录状态后重试';return safe(t);}
      const feed=normalizeFeed({...payload.feed,platform:'xiaohongshu'});if(feed.id!==`xhs:${t.noteId}`)throw new Error('打开的视频与提交的网址不一致');
      const job=onFeed(feed);t.status='done';t.jobId=job.id;return safe(t);
    }
  };
}
