// Wake the paired worker while the user is using the local download page.
// Pairing credentials remain in the extension, never in the page.
(() => {
  document.documentElement.dataset.shizhenExtension=chrome.runtime.getManifest().version;
  window.postMessage({channel:'shizhen:extension-ready'},location.origin);
  window.addEventListener('message',async event=>{
    if(event.source!==window||event.origin!==location.origin||event.data?.channel!=='shizhen:pair-local')return;
    const code=String(event.data.code||'');if(!/^[A-F0-9]{12}$/.test(code))return;
    try{const result=await chrome.runtime.sendMessage({type:'PAIR_LOCAL',code});window.postMessage({channel:'shizhen:pair-result',...result},location.origin);}catch{window.postMessage({channel:'shizhen:pair-result',ok:false,error:'插件连接失败，请刷新后台重试'},location.origin);}
  });
  async function tick(){try{await chrome.runtime.sendMessage({type:'CHECK_LINKS'});}catch{}}
  tick();setInterval(tick,2000);
})();
