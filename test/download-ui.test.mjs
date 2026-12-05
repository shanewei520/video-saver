import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Minimal page fixture exercises the actual injected click handlers, timers and
// remount behavior without a system certificate or live WeChat connection.
function pageFixture() {
  const intervals=[],timeouts=new Map();let sequence=0;
  class Element {
    constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.attributes=[];this.listeners=new Map();this.style={};this.classList={add(){}};this.isConnected=false;this.disabled=false;this.textContent='';this.value='';}
    get innerText(){return this.textContent;}
    append(...children){for(const child of children){child.remove();child.parentElement=this;child.isConnected=this.isConnected;this.children.push(child);if(this.tagName==='SELECT'&&this.children.length===1)this.value=child.value;}}
    remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;this.isConnected=false;}
    replaceChildren(...children){for(const child of this.children)child.remove();this.children=[];this.append(...children);}
    setAttribute(name,value){this[name]=value;}
    getAttribute(name){return this[name]??null;}
    addEventListener(type,callback){this.listeners.set(type,callback);}
    async emit(type='click'){return this.listeners.get(type)?.({preventDefault(){},stopPropagation(){}});}
    closest(selector){return selector==='#__local_channels_control'&&this.id==='__local_channels_control'?this:null;}
    focus(){}
    getBoundingClientRect(){const rect={x:20,y:400,top:400,bottom:448,left:20,right:68,width:48,height:48};return {...rect,toJSON:()=>rect};}
    querySelector(){return this.icon||null;}
    querySelectorAll(){return this.nativeItem?[this.nativeItem]:[];}
    attachShadow(){const owner=this;this.shadowRoot={nodes:new Map(),querySelector(selector){return this.nodes.get(selector)||null;},addEventListener(){},set innerHTML(html){
      this.nodes=new Map();
      if(html.includes('class="download"')){
        const button=new Element('button'),svg=new Element('svg'),caption=new Element('span'),select=new Element('select'),menu=new Element(),message=new Element(),start=new Element('button');
        caption.textContent='下载';button.querySelector=selector=>selector==='svg'?svg:selector==='.caption'?caption:null;
        for(const [selector,element]of [['.download',button],['select',select],['[role=status]',message],['.menu',menu],['.start',start]])this.nodes.set(selector,element);
      }else this.nodes.set('span',new Element('span'));
    }};return this.shadowRoot;}
  }
  const body=new Element('body');body.isConnected=true;
  const group=new Element(),nativeItem=new Element(),icon=new Element('svg');nativeItem.textContent='12';nativeItem.className='op-item';nativeItem.icon=icon;group.className='feed-interact';group.nativeItem=nativeItem;body.append(group);group.append(nativeItem);
  const video=new Element('video');video.paused=false;video.ended=false;video.currentTime=2;video.readyState=4;video.currentSrc='https://finder.video.qq.com/one?encfilekey=one';
  video.getBoundingClientRect=()=>({width:320,height:400,top:0,left:0,right:320,bottom:400});body.append(video);
  function find(id,node=body){if(node.id===id&&node.isConnected)return node;for(const child of node.children){const found=find(id,child);if(found)return found;}return null;}
  const document={body,head:body,readyState:'loading',visibilityState:'visible',createElement:tag=>new Element(tag),getElementById:find,
    querySelectorAll:selector=>selector==='video'?[video]:selector==='.feed-interact'?[group]:selector==='.op-item'?[nativeItem]:[],addEventListener(){},removeEventListener(){}};
  const jobs=[];let creates=0;
  const fetch=async(url,options)=>{
    const data=JSON.parse(options.body);let result;
    if(url.endsWith('capture'))result={accepted:data.feeds.map(f=>f.id)};
    else if(url.endsWith('download')){creates++;let job=jobs.find(j=>j.feedId===data.id);if(!job){job={id:'job-'+data.id,feedId:data.id,quality:'',status:'downloading',bytes:10,total:100};jobs.push(job);}result={...job};}
    else if(url.endsWith('jobs'))result={jobs:jobs.map(j=>({...j}))};
    else result={ok:true};
    return {ok:true,json:async()=>result,headers:{get:()=>null}};
  };
  class XHR{open(){}addEventListener(){}}
  const window={fetch,addEventListener(){},removeEventListener(){}};
  const context=vm.createContext({window,document,XMLHttpRequest:XHR,Node:class{},URL,location:{pathname:'/web/pages/home',href:'https://channels.weixin.qq.com/web/pages/home'},
    getComputedStyle:()=>({display:'flex',visibility:'visible',opacity:'1',color:'rgb(255, 255, 255)'}),innerHeight:800,innerWidth:1000,console,
    setInterval:(callback,ms)=>{const id=++sequence;intervals.push({id,callback,ms});return id;},clearInterval(){},
    setTimeout:(callback,ms)=>{const id=++sequence;timeouts.set(id,{callback,ms});return id;},clearTimeout:id=>timeouts.delete(id)});
  const source=fs.readFileSync(new URL('../public/bridge.js',import.meta.url),'utf8').replace('__LOCAL_CHANNELS_CONFIG__',JSON.stringify({base:'https://channels.weixin.qq.com/local/',token:'fixture',manager:'http://127.0.0.1/'}));
  vm.runInContext(source,context);
  const data=['one','two'].map(id=>({id,objectDesc:{mediaType:4,description:'视频 '+id,media:[{url:`https://finder.video.qq.com/${id}?encfilekey=${id}`,decodeKey:'1'}]}}));
  const capture=()=>vm.runInContext(`JSON.parse(${JSON.stringify(JSON.stringify(data))})`,context);
  capture();
  const tick=()=>intervals.find(t=>t.ms===1500).callback();tick();
  return {document,video,jobs,timeouts,window,capture,tick,get creates(){return creates;},poll:async()=>{await new Promise(r=>setImmediate(r));await intervals.find(t=>t.ms===1000).callback();await new Promise(r=>setImmediate(r));},
    button:()=>find('__local_channels_control').shadowRoot.querySelector('.download'),
    caption:()=>find('__local_channels_control').shadowRoot.querySelector('.download').querySelector('.caption').textContent};
}

test('a 2-second toast survives swiping; progress follows its video after controls remount',async()=>{
  const fixture=pageFixture();
  await fixture.button().emit();await fixture.poll();
  assert.equal(fixture.creates,1);
  const toast=fixture.document.getElementById('__local_channels_toast');
  assert.match(toast.shadowRoot.querySelector('span').textContent,/滑走也会继续/);
  assert.equal([...fixture.timeouts.values()][0].ms,2000);
  fixture.jobs[0].bytes=45;await fixture.poll();assert.equal(fixture.caption(),'45%');
  fixture.video.currentSrc='https://finder.video.qq.com/two?encfilekey=two';fixture.tick();
  assert.equal(fixture.caption(),'下载');assert.equal(toast.isConnected,true,'toast is outside the replaced video controls');
  fixture.document.getElementById('__local_channels_control').remove();
  fixture.video.currentSrc='https://finder.video.qq.com/one?encfilekey=one';fixture.tick();assert.equal(fixture.caption(),'45%');
  await fixture.button().emit();assert.equal(fixture.creates,1,'clicking an in-progress video reuses its task');
  assert.equal(fixture.timeouts.size,1,'repeated click replaces the toast instead of stacking');
  [...fixture.timeouts.values()][0].callback();assert.equal(fixture.document.getElementById('__local_channels_toast'),null);
  fixture.jobs[0].status='done';fixture.jobs[0].exists=true;fixture.jobs[0].filename='one.mp4';await fixture.poll();
  assert.equal(fixture.caption(),'已下载');
  fixture.video.currentSrc='https://finder.video.qq.com/two?encfilekey=two';fixture.tick();
  fixture.video.currentSrc='https://finder.video.qq.com/one?encfilekey=one';fixture.tick();assert.equal(fixture.caption(),'已下载');
  fixture.capture();fixture.capture();assert.equal(fixture.window.__LOCAL_CHANNELS_SAVER__.feeds.size,2,'revisits do not duplicate the viewed feed metadata');
});
test('idle refresh and unchanged download progress never replace the SVG or caption',async()=>{
  const fixture=pageFixture(),button=fixture.button(),svg=button.querySelector('svg'),caption=button.querySelector('.caption');
  let iconWrites=0,textWrites=0,html=svg.innerHTML,text=caption.textContent;
  Object.defineProperty(svg,'innerHTML',{get:()=>html,set:value=>{iconWrites++;html=value;},configurable:true});
  Object.defineProperty(caption,'textContent',{get:()=>text,set:value=>{textWrites++;text=value;},configurable:true});
  for(let i=0;i<10;i++)fixture.tick();
  assert.equal(iconWrites,0);assert.equal(textWrites,0);
  await button.emit();await fixture.poll();
  const afterDownload=textWrites;
  for(let i=0;i<10;i++){fixture.tick();await fixture.poll();}
  assert.equal(iconWrites,0,'the arrow node remains stable while downloading');
  assert.equal(textWrites,afterDownload,'unchanged percentage text is not rebuilt');
  assert.equal(button.disabled,false,'loading does not toggle browser disabled colors');
  fixture.jobs[0].status='done';fixture.jobs[0].exists=true;fixture.jobs[0].filename='one.mp4';await fixture.poll();
  assert.equal(iconWrites,1,'completion changes the glyph exactly once');
  for(let i=0;i<10;i++)fixture.tick();assert.equal(iconWrites,1);
});
