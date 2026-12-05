import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const id='6b12a64f000000000401bb8f';
const source=fs.readFileSync(new URL('../extension/xiaohongshu/content.js',import.meta.url),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function page(layout='right-group'){
  const intervals=[],timers=[],messages=[],listeners=new Map();
  class Element{
    constructor(tag='span'){this.tagName=tag;this.style={};this.children=[];this.listeners=new Map();this.disabled=false;this.value='';this.innerHTML='';this.textContent='';}
    get isConnected(){return this===body||!!this.parentElement?.isConnected;}
    append(child){child.remove();child.parentElement=this;this.children.push(child);}
    prepend(child){this.append(child);this.children.unshift(this.children.pop());}
    insertBefore(child,before){child.remove();child.parentElement=this;const index=this.children.indexOf(before);if(index<0)this.children.push(child);else this.children.splice(index,0,child);}
    get firstElementChild(){return this.children[0]||null;}
    get nextSibling(){return this.parentElement?.children[this.parentElement.children.indexOf(this)+1]||null;}
    remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(child=>child!==this);this.parentElement=null;}
    replaceChildren(){this.children=[];}
    setAttribute(name,value){this[name]=value;}
    addEventListener(type,handler){this.listeners.set(type,handler);}
    click(){this.listeners.get('click')?.({isTrusted:true,preventDefault(){},stopPropagation(){}});}
    getBoundingClientRect(){return {width:640,height:480,top:0,bottom:480,left:0,right:640};}
    querySelector(selector){return this.nodes?.get(selector)||null;}
    attachShadow(){
      const nodes=new Map(),control=new Element('button'),svg=new Element('svg'),caption=new Element();
      control.nodes=new Map([['svg',svg]]);
      for(const [selector,element]of [['button',control],['.trigger',control],['.caption',caption],['select',new Element('select')],['.menu',new Element()],['.status',new Element()],['.start',new Element('button')]])nodes.set(selector,element);
      return this.shadowRoot={querySelector:selector=>nodes.get(selector)||null,set innerHTML(value){},nodes};
    }
  }
  const body=new Element('body'),scope=new Element(),bar=new Element(),outer=new Element(),progress=new Element(),controls=new Element(),fullscreen=new Element(),video=new Element('video');
  body.append(scope);scope.append(bar);scope.append(outer);outer.append(progress);outer.append(controls);scope.append(video);
  if(layout!=='missing-row'){controls.append(fullscreen);fullscreen.computed={cssFloat:layout==='legacy-float'?'right':'none',order:'0',width:'36px',height:'36px',marginTop:layout==='xhs-native'?'46px':'0px',marginLeft:'18px',marginRight:'0px',marginBottom:'0px',alignSelf:'auto'};}
  controls.computed={display:['legacy-flex','xhs-native'].includes(layout)?'flex':'block',flexDirection:'row'};
  video.closest=()=>scope;video.src='';video.currentSrc='';
  scope.querySelector=selector=>selector==='video'?video:selector.includes('.interact-container')?bar:selector.includes('.xg-right-grid')?(layout==='right-group'?controls:null):selector.includes('.xgplayer-fullscreen')?(layout==='missing-row'?null:fullscreen):selector.includes('.xgplayer-controls')?outer:null;
  const find=(id,node=body)=>node.id===id?node:node.children.map(child=>find(id,child)).find(Boolean);
  const document={body,querySelectorAll:()=>[scope],createElement:tag=>new Element(tag),getElementById:find,addEventListener(){}};
  const location={pathname:'/explore/'+id,href:'https://www.xiaohongshu.com/explore/'+id,origin:'https://www.xiaohongshu.com'};
  const window={addEventListener:(type,handler)=>listeners.set(type,handler),postMessage:()=>{}};
  const chrome={runtime:{sendMessage:async message=>{messages.push(message);return {ok:true,data:message.type==='DOWNLOAD'?{feedId:'xhs:'+message.feed.id,status:'downloading',bytes:1,total:10}:message.type==='STATUS'?{jobs:[]}:{requested:false}};}}};
  vm.runInNewContext(source,{window,document,location,chrome,URL,getComputedStyle:element=>element.computed||{},innerHeight:900,innerWidth:1400,setInterval:(callback,ms)=>intervals.push({callback,ms}),setTimeout:(callback,ms)=>{timers.push({callback,ms});}});
  const metadata=note=>listeners.get('message')({source:window,origin:location.origin,data:{channel:'shizhen:xhs:metadata',note}});
  const button=container=>container.children.find(child=>child.shadowRoot)?.shadowRoot.querySelector('button');
  return {bar,outer,progress,controls,fullscreen,video,location,messages,timers,metadata,button,tick:()=>intervals.find(timer=>timer.ms===1500).callback()};
}
test('player and share controls are clickable before metadata, share progress and reuse the same download',async()=>{
  const p=page();
  assert.equal(p.button(p.bar).disabled,false);assert.equal(p.button(p.controls).disabled,false);
  p.video.currentSrc='https://sns-video-bd.xhscdn.com/current.mp4';
  p.button(p.controls).click();await flush();
  assert.equal(p.messages.filter(message=>message.type==='DOWNLOAD').length,1);
  assert.equal(p.messages.find(message=>message.type==='DOWNLOAD').feed.id,id);
  assert.match(p.button(p.bar)['aria-label'],/10%/);
  assert.match(p.button(p.controls)['aria-label'],/10%/);
  p.button(p.bar).click();await flush();
  assert.equal(p.messages.filter(message=>message.type==='DOWNLOAD').length,1);
  p.controls.children[0].remove();p.tick();
  assert.equal(p.controls.children.length,2);assert.match(p.button(p.controls)['aria-label'],/10%/);
});
test('player download stays in the native right controls, never in the seek-bar container',()=>{
  for(const layout of ['right-group','legacy-flex','legacy-float']){
    const p=page(layout),download=p.controls.children.find(child=>child.shadowRoot);
    assert.ok(download,layout);
    assert.deepEqual(p.outer.children,[p.progress,p.controls]);
    assert.equal(download.style.cssFloat,layout==='legacy-float'?'right':'none');
    assert.equal(layout==='legacy-float'?p.fullscreen.nextSibling:download.nextSibling,layout==='legacy-float'?download:p.fullscreen);
    for(let i=0;i<3;i++)p.tick();
    assert.equal(p.controls.children.filter(child=>child.shadowRoot).length,1);
  }
});
test('incomplete or unsupported player controls keep the share download without corrupting the seek bar',()=>{
  for(const layout of ['missing-row','unsupported']){
    const p=page(layout);
    assert.equal(p.button(p.controls),undefined);
    assert.ok(p.button(p.bar));
    assert.deepEqual(p.outer.children,[p.progress,p.controls]);
  }
});
test('native XHS 100px controls inherit icon margins and size, including responsive changes',()=>{
  const p=page('xhs-native'),download=p.controls.children.find(child=>child.shadowRoot);
  assert.equal(download.style.marginTop,'46px');assert.equal(download.style.marginLeft,'18px');
  assert.equal(download.style.width,'36px');assert.equal(download.style.height,'36px');
  p.fullscreen.computed.marginTop='20px';p.fullscreen.computed.height='32px';p.tick();
  assert.equal(download.style.marginTop,'20px');assert.equal(download.style.height,'32px');
  assert.equal(p.controls.children.filter(child=>child.shadowRoot).length,1);
});
test('navigation during recognition cannot enqueue the previous note',async()=>{
  const p=page();p.button(p.controls).click();
  p.location.pathname='/explore/another123';
  for(let i=0;i<6;i++){p.timers.find(timer=>timer.ms===250)?.callback();p.timers.splice(p.timers.findIndex(timer=>timer.ms===250),1);await flush();}
  assert.equal(p.messages.filter(message=>message.type==='DOWNLOAD').length,0);
  assert.equal(p.button(p.controls).disabled,false);
});
test('extract requests immediately read wrapped Map state and resolve CDN-relative URLs',()=>{
  const emitted=[],handlers=new Map(),location={pathname:'/explore/'+id,href:'https://www.xiaohongshu.com/explore/'+id,origin:'https://www.xiaohongshu.com'};
  const note={title:'当前视频',video:{media:{stream:{h264:[{masterUrl:'//sns-video-bd.xhscdn.com/current.mp4'}]}}}};
  const window={__INITIAL_STATE__:{note:{_rawValue:{noteDetailMap:new Map([[id,{note}]])}}},addEventListener:(type,handler)=>handlers.set(type,handler),postMessage:value=>emitted.push(value)};
  const document={querySelector:()=>({querySelector:()=>null}),getElementById:()=>null,addEventListener(){}};
  vm.runInNewContext(fs.readFileSync(new URL('../extension/xiaohongshu/extractor.js',import.meta.url),'utf8'),{window,document,location,URL,setInterval(){}});
  assert.equal(emitted.at(-1).note.url,'https://sns-video-bd.xhscdn.com/current.mp4');
  const count=emitted.length;
  handlers.get('message')({source:window,origin:'https://evil.example',data:{channel:'shizhen:xhs:extract'}});
  assert.equal(emitted.length,count);
  note.title='重新识别';handlers.get('message')({source:window,origin:location.origin,data:{channel:'shizhen:xhs:extract'}});
  assert.equal(emitted.at(-1).note.title,'重新识别');
});
