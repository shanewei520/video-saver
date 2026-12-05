import fs from 'node:fs';
import path from 'node:path';
import {ROOT,INSTALLERS,XHS_ARCHIVE_NAME,RELEASE_VERSION} from '../src/config.mjs';
import {renderConnectionPage} from './site-connection.mjs';
const repository=process.argv[2]||'shanewei520/video-saver';
if(!/^[\w.-]+\/[\w.-]+$/.test(repository))throw new Error('Invalid GitHub repository');
let html=fs.readFileSync(path.join(ROOT,'public/index.html'),'utf8');
const read=name=>fs.readFileSync(path.join(ROOT,'public',name),'utf8');
const code=read('app.js')+'\n'+read('download-device.js').replace('export async function','async function')+'\n'+read('downloads.js').replace("import {detectDownloadDevice} from './download-device.js';",'');
const release=`https://github.com/${repository}/releases/download/v${RELEASE_VERSION}/`;
for(const [key,name]of Object.entries({...INSTALLERS,'xiaohongshu-extension.zip':XHS_ARCHIVE_NAME}))html=html.replaceAll('/downloads/'+key,release+encodeURIComponent(name));
html=html.replaceAll('/downloads/'+XHS_ARCHIVE_NAME,release+encodeURIComponent(XHS_ARCHIVE_NAME));
html=html.replace(/<meta name="local-token"[^>]*>/,'').replace('<link rel="stylesheet" href="/style.css">','<style>'+read('style.css')+'</style>')
 .replace('<script src="/app.js" defer></script>','').replace('<script type="module" src="/downloads.js"></script>','').replace(/<script[^>]*src="\/extension-autoconnect.js"[^>]*><\/script>/g,'');
html=html.replaceAll('href="/dashboard','href="./connect.html');
for(const file of ['mark.svg','platforms/wechat-channels.png','platforms/xiaohongshu.png']){
 const mime=file.endsWith('.svg')?'image/svg+xml':'image/png';
 html=html.replaceAll('/brand/'+file,'data:'+mime+';base64,'+fs.readFileSync(path.join(ROOT,'public/brand',file)).toString('base64'));
}
html=html.replace('</body>','<script type="module">'+code+'</script></body>');
const output=path.join(ROOT,'.local/github-site');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'index.html'),html);
fs.writeFileSync(path.join(output,'connect.html'),renderConnectionPage(name=>release+encodeURIComponent(name)));
console.log(path.join(output,'index.html'));
