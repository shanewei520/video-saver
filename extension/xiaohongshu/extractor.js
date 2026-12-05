/* Read only the currently opened note. Never read cookies or request account APIs. */
(() => {
  if(window.__SHIZHEN_XHS_EXTRACTOR__)return;
  window.__SHIZHEN_XHS_EXTRACTOR__=true;
  const unwrap=x=>x?.value??x?._value??x?._rawValue??x;
  function videoURL(value){if(typeof value!=='string'||!value)return null;try{const u=new URL(value,location.href);return /^(https?:)$/.test(u.protocol)&&(u.hostname==='xhscdn.com'||u.hostname.endsWith('.xhscdn.com'))&&!/\.m3u8(?:\?|$)/i.test(u.href)?u.href:null;}catch{return null;}}
  function noteId(){return location.pathname.match(/\/(?:explore|discovery\/item|red_video)\/([a-zA-Z0-9_-]{6,100})/)?.[1]||new URL(location.href).searchParams.get('note_id');}
  function readNote(id){
    const roots=[unwrap(window.__INITIAL_STATE__?.note),unwrap(window.__INITIAL_SSR_STATE__?.note)];
    const app=document.getElementById('app')?.__vue_app__;
    const pinia=app?.config?.globalProperties?.$pinia;
    if(pinia)roots.push(unwrap(pinia.state)?.note);
    for(const raw of roots){const root=unwrap(raw),map=unwrap(root?.noteDetailMap),entry=unwrap(typeof map?.get==='function'?map.get(id):map?.[id]);const note=unwrap(entry?.note??entry?.data?.note??entry);if(note?.video&&(!note.noteId&&!note.id||String(note.noteId||note.id)===id))return note;const detail=unwrap(root?.noteData);if(detail?.video&&String(detail.noteId||detail.id)===id)return detail;}
    return null;
  }
  function current(){
    const id=noteId();if(!id)return null;
    const scope=document.querySelector('#noteContainer,.note-container,.note-detail-mask');
    if(!scope)return null;
    const note=readNote(id),variants=[];
    const streams=note?.video?.media?.stream||note?.video?.stream||{};
    for(const codec of ['h264','h265','av1']){
      const rows=Array.isArray(streams[codec])?streams[codec]:[];
      rows.forEach((item,index)=>{
        const url=videoURL(item.masterUrl||item.master_url||item.url||item.backupUrls?.[0]);
        if(url)variants.push({fileFormat:`${codec}-${index}`,url,width:Number(item.width)||0,height:Number(item.height)||0,label:[item.width&&item.height?`${item.width} × ${item.height}`:'平台画质',codec.toUpperCase()].join(' · ')});
      });
      if(variants.length)break;
    }
    variants.sort((a,b)=>b.width*b.height-a.width*a.height);
    const video=scope.querySelector('video');
    const fallback=videoURL(video?.currentSrc)||videoURL(video?.src)||videoURL(video?.querySelector('source')?.src)||videoURL(note?.video?.url);
    if(!variants.length&&!fallback)return null;
    const interaction=note?.interactInfo||note?.interact_info||{};
    return {id,platform:'xiaohongshu',stats:{likes:interaction.likedCount??interaction.liked_count??scope.querySelector('.like-wrapper .count')?.textContent??null,shares:interaction.shareCount??interaction.share_count??scope.querySelector('.share-wrapper .count')?.textContent??null,comments:interaction.commentCount??interaction.comment_count??scope.querySelector('.chat-wrapper .count,.comment-wrapper .count')?.textContent??null},title:String(note?.title||note?.desc||scope.querySelector('#detail-title,.title')?.textContent||'小红书视频').slice(0,300),
      author:String(note?.user?.nickname||note?.user?.nickName||scope.querySelector('.author-container .name,.author-container .username,.author .name')?.textContent||'').trim(),url:variants[0]?.url||fallback,specs:variants,key:'',encLimit:0};
  }
  function tick(){try{window.postMessage({channel:'shizhen:xhs:metadata',note:current()},location.origin);}catch{}}
  window.addEventListener?.('message',event=>{if(event.source===window&&event.origin===location.origin&&event.data?.channel==='shizhen:xhs:extract')tick();});
  setInterval(tick,1250);
  document.addEventListener('DOMContentLoaded',tick,{once:true});
  tick();
})();
