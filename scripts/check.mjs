import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from '../src/config.mjs';
let count=0;
for(const directory of ['src','scripts','public','extension/xiaohongshu','desktop'])for(const item of fs.readdirSync(path.join(ROOT,directory),{withFileTypes:true}))if(item.isFile()&&/\.(?:[cm]?js)$/.test(item.name)){
  execFileSync(process.execPath,['--check',path.join(ROOT,directory,item.name)],{stdio:'pipe'});count++;
}
const manifest=JSON.parse(fs.readFileSync(path.join(ROOT,'extension/xiaohongshu/manifest.json'),'utf8'));
for(const file of [manifest.background.service_worker,manifest.action.default_popup,...Object.values(manifest.icons),...manifest.content_scripts.flatMap(x=>x.js)])if(!fs.existsSync(path.join(ROOT,'extension/xiaohongshu',file)))throw new Error('缺少插件文件：'+file);
console.log(`语法检查通过：${count} 个 JavaScript 文件；插件资源齐全。`);
