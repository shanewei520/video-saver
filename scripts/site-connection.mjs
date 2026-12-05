import fs from 'node:fs';
import path from 'node:path';
import {ROOT,INSTALLERS} from '../src/config.mjs';

export function renderConnectionPage(installerURL) {
  const read=name=>fs.readFileSync(path.join(ROOT,'public',name),'utf8');
  let html=read('connect.html');
  const code=read('app.js')+'\n'+read('download-device.js')+'\n'+read('backend-connect.js').replace("import {detectDownloadDevice} from './download-device.js';",'');
  for(const [key,name]of Object.entries(INSTALLERS))html=html.replaceAll('/downloads/'+key,installerURL(name));
  html=html.replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+read('style.css')+'</style>')
    .replace('<link rel="stylesheet" href="/backend-connect.css">',()=>'<style>'+read('backend-connect.css')+'</style>')
    .replace('<script type="module" src="/backend-connect.js"></script>','')
    .replace('<script src="/app.js" defer></script>','')
    .replace('</body>',()=>'<script type="module">'+code+'</script></body>');
  for(const file of ['mark.svg','platforms/wechat-channels.png','platforms/xiaohongshu.png']){
    const mime=file.endsWith('.svg')?'image/svg+xml':'image/png';
    html=html.replaceAll('"/brand/'+file+'"','"data:'+mime+';base64,'+fs.readFileSync(path.join(ROOT,'public/brand',file)).toString('base64')+'"');
  }
  return html;
}
