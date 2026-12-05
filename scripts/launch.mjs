import { spawn } from 'node:child_process';
import path from 'node:path';
import { ROOT, LOCAL_ORIGIN } from '../src/config.mjs';

const open=()=>spawn(process.platform==='win32'?'explorer.exe':'/usr/bin/open',[LOCAL_ORIGIN],{stdio:'ignore',windowsHide:true}).unref();
let already=false;
try {already=(await fetch(`${LOCAL_ORIGIN}/health`,{signal:AbortSignal.timeout(800)}).then(r=>r.json())).app==='local-channels-saver';}catch{}
if(already){console.log('下载器已经运行，正在打开管理页。');open();}
else {
  const child=spawn(process.execPath,[path.join(ROOT,'src/server.mjs')],{cwd:ROOT,stdio:'inherit'});
  child.on('exit',code=>{process.exitCode=code||0;});
  process.on('SIGINT',()=>child.kill('SIGINT'));process.on('SIGTERM',()=>child.kill('SIGTERM'));
  for(let i=0;i<30;i++) {
    await new Promise(resolve=>setTimeout(resolve,250));
    if(child.exitCode!==null)break;
    try{if((await fetch(`${LOCAL_ORIGIN}/health`,{signal:AbortSignal.timeout(500)}).then(r=>r.json())).app==='local-channels-saver'){open();break;}}catch{}
  }
}
