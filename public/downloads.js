import {detectDownloadDevice} from './download-device.js';
const selectors=[...document.querySelectorAll('.platform-download')];
const links=new Map([...document.querySelectorAll('[data-download-key]')].map(a=>[a.dataset.downloadKey,{href:a.getAttribute('href'),filename:a.getAttribute('download')} ]));
const fine=matchMedia('(hover: hover) and (pointer: fine)');
let device={os:/Windows/i.test(navigator.userAgent)?'windows':/Mac/i.test(navigator.platform)&&navigator.maxTouchPoints<2?'mac':'',arch:null};
function target(link,key){const item=links.get(key);if(item){link.setAttribute('href',item.href);link.setAttribute('download',item.filename);}}
function applyDevice(){
  for(const badge of document.querySelectorAll('[data-current-os]'))badge.hidden=badge.dataset.currentOs!==device.os;
  for(const dot of document.querySelectorAll('[data-current-arch]'))dot.hidden=dot.dataset.currentArch!==device.arch;
  for(const link of document.querySelectorAll('[data-download-default]')){
    target(link,device.os==='windows'?'windows-x64':device.os==='mac'?(device.key||'mac-universal'):'mac-universal');
  }
  for(const link of document.querySelectorAll('[data-mac-default]'))target(link,device.os==='mac'&&device.arch?'mac-'+device.arch:'mac-universal');
}
applyDevice();
function renderer(){
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl');
  if(!gl)return '';
  const extension=gl.getExtension('WEBGL_debug_renderer_info');
  const value=extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):'';
  gl.getExtension('WEBGL_lose_context')?.loseContext();return value;
}
detectDownloadDevice(navigator,renderer).then(result=>{device=result;applyDevice();});
function close(selector){
  selector.dataset.open='false';selector.querySelector('.download-options').hidden=true;
  for(const control of selector.querySelectorAll('[aria-expanded]'))control.setAttribute('aria-expanded','false');
  selector.querySelector('.mac-version-options').hidden=true;
}
function fitPanel(selector){
  const panel=selector.querySelector('.download-options'),sheet=panel.querySelector('.download-sheet');
  const available=Math.max(48,Math.floor(innerHeight-panel.getBoundingClientRect().top-24));
  sheet.style.maxHeight=available+'px';
  const constrained=sheet.scrollHeight>available;
  selector.dataset.constrained=String(constrained);
  sheet.style.overflowY=constrained?'auto':'visible';
}
function open(selector){
  for(const other of selectors)if(other!==selector)close(other);
  selector.dataset.open='true';selector.querySelector('.download-options').hidden=false;
  for(const control of selector.querySelectorAll('[aria-controls]'))control.setAttribute('aria-expanded','true');
  fitPanel(selector);
}
for(const selector of selectors){
  let leaveTimer;
  const primary=selector.querySelector('.download-default'),panel=selector.querySelector('.download-options'),mac=selector.querySelector('.mac-download-entry'),choices=selector.querySelector('.mac-version-options'),macToggle=selector.querySelector('.mac-versions-toggle');
  function showMac(){
    choices.hidden=false;macToggle.setAttribute('aria-expanded','true');
    selector.dataset.submenuSide=mac.getBoundingClientRect().right+248>innerWidth?'left':'right';
    fitPanel(selector);
  }
  selector.addEventListener('pointerenter',()=>{clearTimeout(leaveTimer);if(fine.matches)open(selector);});
  selector.addEventListener('pointerleave',()=>{if(fine.matches)leaveTimer=setTimeout(()=>close(selector),140);});
  selector.addEventListener('focusout',event=>{if(!selector.contains(event.relatedTarget))close(selector);});
  primary.addEventListener('click',event=>{if(!device.os){event.preventDefault();open(selector);}});
  selector.querySelector('.download-versions-toggle').addEventListener('click',()=>selector.dataset.open==='true'?close(selector):open(selector));
  mac.addEventListener('pointerenter',()=>{if(fine.matches)showMac();});
  mac.addEventListener('pointerleave',()=>{if(fine.matches){choices.hidden=true;macToggle.setAttribute('aria-expanded','false');}});
  macToggle.addEventListener('click',()=>{if(fine.matches||choices.hidden)showMac();else{choices.hidden=true;macToggle.setAttribute('aria-expanded','false');}});
  selector.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();close(selector);primary.focus();}
    if(event.key==='ArrowDown'&&event.target===primary){event.preventDefault();open(selector);panel.querySelector('a').focus();}
    if(event.key==='ArrowRight'&&mac.contains(event.target)){event.preventDefault();showMac();choices.querySelector('a').focus();}
  });
  panel.addEventListener('click',event=>{if(event.target.closest('a'))close(selector);});
}
document.addEventListener('click',event=>{if(!event.target.closest('.platform-download'))selectors.forEach(close);});
for(const event of ['resize','scroll'])window.addEventListener(event,()=>{for(const selector of selectors)if(selector.dataset.open==='true')fitPanel(selector);},{passive:true});
