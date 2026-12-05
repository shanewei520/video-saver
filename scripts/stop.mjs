import { restoreNetwork } from '../src/platform.mjs';
import { LOCAL_ORIGIN } from '../src/config.mjs';

try {
  console.log(restoreNetwork(true)?'代理设置已恢复。':'没有待恢复的代理设置。');
  let alive=false;try{alive=(await fetch(`${LOCAL_ORIGIN}/health`,{signal:AbortSignal.timeout(1500)}).then(r=>r.json())).app==='local-channels-saver';}catch{}
  if(alive) {
    const html=await fetch(LOCAL_ORIGIN).then(r=>r.text());
    const token=html.match(/name="local-token" content="([a-f0-9]+)"/)?.[1];
    if(!token)throw new Error('无法验证本地下载器会话。');
    const result=await fetch(`${LOCAL_ORIGIN}/api/shutdown`,{method:'POST',headers:{'Content-Type':'application/json','X-Local-Token':token},body:'{}'});
    if(!result.ok)throw new Error('停止请求失败。');
    console.log('已请求停止下载器。');
  }else console.log('下载器未运行。');
}catch(e){console.error(e.message);process.exitCode=1;}
