(() => {
  const ID='shizhen-xhs-native-download';
  let playerHost,playerButton,playerCaption;
  let feed=null,host,button,caption,select,menu,status,busy=false,stamp='',captureStamp='',capturedAt=0,iconStamp='';
  const jobs=new Map();
  let linkRequested=false;
  send('LINK_CONTEXT').then(result=>{linkRequested=result.requested;}).catch(()=>{});
  const arrow='<path d="M12 3v12m-4-4 4 4 4-4M5 17v4h14v-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>';
  async function send(type,data={}){const response=await chrome.runtime.sendMessage({type,...data});if(!response?.ok)throw new Error(response?.error||'插件连接已断开，请刷新页面');return response.data;}
  function visible(el){if(!el)return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;}
  function noteScope(){return [...document.querySelectorAll('#noteContainer,.note-container')].find(visible);}
  function currentNoteId(){return location.pathname.match(/\/(?:explore|discovery\/item|red_video)\/([a-zA-Z0-9_-]{6,100})/)?.[1]||new URL(location.href).searchParams.get('note_id');}
  function playableURL(value){if(typeof value!=='string'||!value)return null;try{const u=new URL(value,location.href);return /^https?:$/.test(u.protocol)&&(u.hostname==='xhscdn.com'||u.hostname.endsWith('.xhscdn.com'))&&!/\.m3u8(?:\?|$)/i.test(u.href)?u.href:null;}catch{return null;}}
  function readPlayer(){
    const scope=noteScope(),video=scope?.querySelector('video'),id=currentNoteId();
    const url=playableURL(video?.currentSrc)||playableURL(video?.src)||playableURL(video?.querySelector('source')?.src);
    if(!id||!url)return null;
    return {id,platform:'xiaohongshu',title:String(scope.querySelector('#detail-title,.title')?.textContent||'小红书视频').trim().slice(0,300),author:String(scope.querySelector('.author-container .name,.author .name')?.textContent||'').trim(),url,specs:[],key:'',encLimit:0};
  }
  function trigger(event){event.preventDefault();event.stopPropagation();if(!event.isTrusted)return;if(event.shiftKey&&menu){openMenu();return;}download();}
  function playerSlot(root){
    const group=root?.querySelector('.xg-right-grid,.xgplayer-controls-right,.xgplayer-controls .right,.player-controls .right,.video-controls .right');
    const fullscreen=root?.querySelector('.xgplayer-fullscreen,xg-fullscreen,[data-index="fullscreen"]');
    if(group)return {target:group,before:fullscreen?.parentElement===group?fullscreen:group.firstElementChild,reference:fullscreen?.parentElement===group?fullscreen:group.firstElementChild,order:'-1',float:'none'};
    // Older players float individual controls inside an inner row. The outer
    // controls container also owns the seek bar and must never receive a button.
    const target=fullscreen?.parentElement;
    if(!target)return null;
    const controlStyle=getComputedStyle(fullscreen),rowStyle=getComputedStyle(target);
    if(controlStyle.cssFloat==='right')return {target,after:fullscreen,reference:fullscreen,order:controlStyle.order,float:'right'};
    if((/^(inline-)?flex$/.test(rowStyle.display)&&!rowStyle.flexDirection.startsWith('column'))||/^(inline-)?grid$/.test(rowStyle.display))return {target,before:fullscreen,reference:fullscreen,order:controlStyle.order,float:'none'};
    return null;
  }
  function mountPlayer(scope){
    const video=scope?.querySelector('video');
    const root=video?.closest('.xgplayer,.video-player,.player-container,.video-player-wrapper,.player-wrapper')||scope;
    const slot=playerSlot(root),target=slot?.target;
    if(!video||!target){playerHost?.remove();playerHost=null;playerButton=null;playerCaption=null;return;}
    // XHS positions native icons with a 46px top margin in a 100px controls
    // layer. Matching only flex order leaves our icon up on the seek bar.
    const native=slot.reference?getComputedStyle(slot.reference):null;
    const layout={width:native?.width||'40px',height:native?.height||'40px',marginTop:native?.marginTop||'0px',marginBottom:native?.marginBottom||'0px',marginLeft:native?.marginLeft||'0px',marginRight:native?.marginRight||'0px',alignSelf:native?.alignSelf||'auto',order:slot.order,cssFloat:slot.float};
    if(playerHost?.isConnected&&playerHost.parentElement===target){for(const [key,value]of Object.entries(layout))if(playerHost.style[key]!==value)playerHost.style[key]=value;return;}
    playerHost?.remove();playerHost=document.createElement('span');playerHost.id=ID+'-player';
    Object.assign(playerHost.style,{display:'inline-flex',position:'relative',alignItems:'center',justifyContent:'center',flexShrink:'0',boxSizing:'border-box',verticalAlign:'middle',pointerEvents:'auto',color:'#fff',...layout});
    const rootShadow=playerHost.attachShadow({mode:'open'});
    rootShadow.innerHTML=`<style>:host{color:inherit}.trigger{appearance:none;box-sizing:border-box;width:100%;height:100%;padding:6px;border:0;background:none;color:inherit;display:grid;place-items:center;cursor:pointer;border-radius:6px}.trigger:hover{background:#ffffff1a}.trigger:focus-visible{outline:2px solid #fff;outline-offset:-3px}.trigger:disabled{cursor:progress}.trigger svg{width:24px;height:24px}.caption{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}</style><button class="trigger" aria-label="下载当前小红书视频" title="下载到桌面/小红书视频"><svg viewBox="0 0 24 24">${arrow}</svg><span class="caption">下载</span></button>`;
    playerButton=rootShadow.querySelector('button');playerCaption=rootShadow.querySelector('.caption');
    playerButton.addEventListener('click',trigger);
    if(slot.after)target.insertBefore(playerHost,slot.after.nextSibling);else target.insertBefore(playerHost,slot.before||null);
  }
  function toast(text){
    let box=document.getElementById('shizhen-xhs-toast');if(box)box.remove();box=document.createElement('div');box.id='shizhen-xhs-toast';box.setAttribute('role','status');box.textContent=text;
    Object.assign(box.style,{position:'fixed',bottom:'28px',left:'50%',transform:'translateX(-50%)',zIndex:'2147483647',padding:'12px 18px',borderRadius:'10px',background:'#20231f',color:'#fff',font:'13px -apple-system,BlinkMacSystemFont,sans-serif',maxWidth:'min(420px,90vw)',boxShadow:'0 6px 24px #0003'});document.body.append(box);setTimeout(()=>box.remove(),2000);
  }
  function mount(){
    const scope=noteScope();mountPlayer(scope);
    const bar=scope?.querySelector('.interact-container .buttons,.interactions .buttons,.engage-bar .buttons'),parent=bar?.querySelector('.share-wrapper')||bar;
    if(!parent||!scope.querySelector('video')){host?.remove();host=null;button=null;caption=null;select=null;menu=null;status=null;stamp='';return;}
    if(host?.isConnected&&host.parentElement===parent)return;
    host?.remove();host=document.createElement('span');host.id=ID;
    Object.assign(host.style,{display:'inline-flex',alignItems:'center',position:'relative',flexShrink:'0'});
    if(parent!==bar){parent.style.display='inline-flex';parent.style.alignItems='center';parent.style.gap='12px';parent.style.width='auto';}
    const shadow=host.attachShadow({mode:'open'});
    shadow.innerHTML=`<style>:host{color:inherit;font:inherit}.trigger{appearance:none;border:0;background:none;color:inherit;width:36px;height:40px;display:grid;place-items:center;padding:6px;cursor:pointer;border-radius:8px}.trigger:hover{background:rgba(127,127,127,.09)}.trigger:disabled{opacity:.35;cursor:default}.trigger:focus-visible,.start:focus-visible,select:focus-visible{outline:2px solid #ff2442;outline-offset:3px}.trigger svg{width:24px;height:24px}.caption{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.menu{position:fixed;inset:auto;z-index:2147483647;margin:0;background:#fff;color:#333;border:1px solid #e9e9e9;border-radius:12px;padding:16px;box-shadow:0 8px 32px #0002;width:240px;font:13px/1.5 -apple-system,BlinkMacSystemFont,sans-serif}.menu::backdrop{background:transparent}.menu p{margin:0 0 12px}select,.start{box-sizing:border-box;width:100%;min-height:40px;border-radius:7px;font:inherit}select{background:#f5f5f5;color:#333;border:1px solid #e8e8e8;padding:0 8px}.start{margin-top:8px;border:0;background:#ff2442;color:white;cursor:pointer}.status{font-size:11px;color:#777;margin-top:10px;overflow-wrap:anywhere}a{color:#777;text-decoration:none}[hidden]{display:none!important}</style><button class="trigger" disabled aria-label="下载当前小红书视频" title="下载视频；右键选择画质"><svg viewBox="0 0 24 24">${arrow}</svg><span class="caption">下载</span></button><div class="menu" popover="auto" hidden><p>保存到本地后台</p><select aria-label="下载画质"></select><button class="start">下载视频</button><div class="status" role="status"></div><p style="margin:12px 0 0;font-size:11px"><a href="http://127.0.0.1:19865/dashboard" target="_blank" rel="noreferrer">查看下载后台 ↗</a></p></div>`;
    parent.append(host);button=shadow.querySelector('.trigger');caption=shadow.querySelector('.caption');select=shadow.querySelector('select');menu=shadow.querySelector('.menu');status=shadow.querySelector('.status');
    button.addEventListener('click',trigger);
    button.addEventListener('contextmenu',event=>{event.preventDefault();event.stopPropagation();openMenu();});
    shadow.querySelector('.start').addEventListener('click',event=>{if(event.isTrusted)download();});
    stamp='';iconStamp='';render();
  }
  function openMenu(){if(!menu||!button)return;menu.hidden=false;const r=button.getBoundingClientRect();menu.style.left=`${Math.min(innerWidth-252,Math.max(12,r.right-240))}px`;menu.style.top=`${Math.max(12,r.top-224)}px`;if(menu.showPopover)try{menu.showPopover();}catch{}select.focus();}
  function closeMenu(){if(menu?.hidePopover)try{menu.hidePopover();}catch{}if(menu)menu.hidden=true;}
  async function download(){
    if(busy)return;
    const expectedId=currentNoteId();
    busy=true;render();
    try{
      for(let i=0;i<6&&(!feed||feed.id!==expectedId);i++){
        window.postMessage({channel:'shizhen:xhs:extract'},location.origin);
        feed=readPlayer()||feed;
        if(feed?.id===expectedId)break;
        await new Promise(resolve=>setTimeout(resolve,250));
      }
      if(currentNoteId()!==expectedId)throw new Error('视频已切换，请重新点击下载');
      if(!feed||feed.id!==expectedId)throw new Error('尚未取得这条视频的地址，请播放视频后再点击下载');
      const job=jobs.get('xhs:'+feed.id);
      if(job&&(['queued','downloading'].includes(job.status)||(job.status==='done'&&job.exists))){toast(job.status==='done'?'这个视频已保存到桌面/小红书视频':'正在后台下载，滑走也会继续');return;}
      const result=await send('DOWNLOAD',{feed,quality:select?.value||''});jobs.set(result.feedId,result);closeMenu();toast(result.status==='done'?'视频已保存到桌面/小红书视频':'已开始下载到桌面/小红书视频');
    }
    catch(e){toast(e.message);if(status)status.textContent=e.message;}
    finally{busy=false;render();}
  }
  function render(){
    if(feed&&feed.id!==currentNoteId())feed=null;
    if(button)button.disabled=busy;
    if(playerButton)playerButton.disabled=busy;
    if(!button&&!playerButton)return;
    const job=feed?jobs.get('xhs:'+feed.id):null;
    const text=busy?'正在加入':job?.status==='done'&&job.exists?'已下载':job?.status==='downloading'?(job.total?`${Math.min(99,Math.round(job.bytes/job.total*100))}%`:'下载中'):job?.status==='queued'?'排队中':feed?'下载':'等待识别';
    for(const [control,label]of [[button,caption],[playerButton,playerCaption]])if(control){control.title=feed?'下载到桌面/小红书视频':'点击识别当前视频并保存到桌面';control.setAttribute('aria-label',`${text}当前小红书视频`);if(label&&label.textContent!==text)label.textContent=text;}
    let icon=arrow;
    if(job?.status==='done'&&job.exists)icon='<path d="m5 12 5 5 10-11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>';
    else if(['queued','downloading'].includes(job?.status)){const progress=job.total?Math.min(1,job.bytes/job.total):.15;icon=`<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-opacity=".15" stroke-width="1.7"/><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-dasharray="${progress*56.55} 56.55" transform="rotate(-90 12 12)"/>`;}
    for(const control of [button,playerButton])if(control){const svg=control.querySelector('svg');if(svg.innerHTML!==icon)svg.innerHTML=icon;}
    const next=feed?feed.id+JSON.stringify(feed.specs):'';
    if(select&&next!==stamp){stamp=next;select.replaceChildren();for(const [value,label]of [['','最佳可用画质'],...(feed?.specs||[]).map(s=>[s.fileFormat,s.label])]){const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option);}status.textContent=feed?.title||'点击下载时会重新识别当前视频';}
  }
  window.addEventListener('message',event=>{
    if(event.source!==window||event.origin!==location.origin||event.data?.channel!=='shizhen:xhs:metadata')return;
    const data=event.data.note;
    if(data&&data.id===currentNoteId()&&/^[a-zA-Z0-9_-]{6,100}$/.test(data.id)&&playableURL(data.url))feed=data;else feed=readPlayer();
    mount();render();
  });
  setInterval(()=>{mount();render();if(feed&&(!document.hidden||linkRequested)&&noteScope()){const key=JSON.stringify(feed);if(key!==captureStamp||Date.now()-capturedAt>15000)send('CAPTURE',{feed}).then(()=>{captureStamp=key;capturedAt=Date.now();}).catch(()=>{});}},1500);
  setInterval(()=>send('STATUS').then(state=>{for(const job of state.jobs||[])jobs.set(job.feedId,job);render();}).catch(()=>{}),2000);
  window.addEventListener('resize',()=>{mount();render();});
  document.addEventListener('fullscreenchange',()=>{mount();render();});
  mount();render();window.postMessage({channel:'shizhen:xhs:extract'},location.origin);
})();
