import {detectDownloadDevice} from './download-device.js';

export function probeBackend(makeImage=()=>new Image(), timeoutMs=1800) {
  return new Promise(resolve=>{
    // A public brand image works with legacy apps' strict Origin checks.
    // No API, authentication token or local user data is requested.
    let image,timer,finished=false;
    function finish(ready){
      if(finished)return;finished=true;clearTimeout(timer);
      if(image){image.onload=null;image.onerror=null;image.removeAttribute?.('src');}
      resolve(ready);
    }
    try{
      image=makeImage();image.referrerPolicy='no-referrer';
      image.onload=()=>finish(true);image.onerror=()=>finish(false);
      timer=setTimeout(()=>finish(false),timeoutMs);
      image.src='http://127.0.0.1:19865/brand/platforms/xiaohongshu.png?connect='+Date.now();
    }catch{finish(false);}
  });
}

export function dashboardTarget(hash) {
  return 'http://127.0.0.1:19865/dashboard'+(['#tools','#library','#download-link'].includes(hash)?hash:'');
}

export async function localAccessPermission(nav) {
  try{return (await nav.permissions.query({name:'local-network-access'})).state;}
  catch{return 'unknown';}
}

if(typeof document!=='undefined') {
  const heading=document.getElementById('connection-title');
  const accent=document.getElementById('connection-accent');
  const status=document.getElementById('connection-status');
  const steps=document.getElementById('connection-help');
  const retry=document.getElementById('connection-retry');
  const download=document.getElementById('connection-download');
  const manual=document.getElementById('connection-manual');
  let checking=false;
  async function connect(retryAttempt=false) {
    if(checking)return;
    checking=true;retry.disabled=true;retry.textContent='正在连接…';
    heading.textContent='正在连接，';accent.textContent='稍等片刻';
    status.textContent='应用已启动时，将直接进入下载后台。';
    document.body.setAttribute('aria-busy','true');
    const reachable=await probeBackend(undefined,retryAttempt?12000:1800);
    if(reachable){location.replace(dashboardTarget(location.hash));return;}
    const permission=await localAccessPermission(navigator);
    document.body.dataset.localAccess=permission;
    heading.textContent=permission==='denied'||permission==='prompt'?'允许连接，':'打开应用，';accent.textContent='继续下载';
    status.textContent=permission==='denied'?'浏览器尚未允许连接本机。请在地址栏旁的网站权限中允许访问本地网络，再重新连接。':
      permission==='prompt'?'请允许浏览器访问本地网络，再重新连接电脑上的「视频下载助手」。':
      '尚未连接到本机应用。请先打开「视频下载助手」，再重新连接。';
    steps.hidden=false;retry.disabled=false;retry.textContent='已启动，重新连接';checking=false;
    document.body.removeAttribute('aria-busy');
  }
  manual.href=dashboardTarget(location.hash);
  retry.addEventListener('click',()=>connect(true));
  if(navigator.permissions?.query)navigator.permissions.query({name:'local-network-access'}).then(permission=>{
    permission.addEventListener('change',()=>{if(permission.state==='granted')connect();});
  }).catch(()=>{});
  const os=/Windows/i.test(navigator.userAgent)?'windows':/Mac/i.test(navigator.platform)?'mac':'';
  for(const row of document.querySelectorAll('[data-launch-os]'))row.hidden=!!os&&row.dataset.launchOs!==os;
  detectDownloadDevice(navigator).then(device=>{
    const key=device.os==='windows'?'windows-x64':device.key||'mac-universal';
    const target=document.querySelector('[data-installer="'+key+'"]');
    if(target)download.href=target.getAttribute('href');
    if(!device.os){download.href='./#download';download.textContent='查看桌面应用下载';}
  });
  steps.hidden=true;
  connect();
  window.addEventListener('pageshow',event=>{if(event.persisted)connect();});
}
