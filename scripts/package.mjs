import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ROOT, XHS_ARCHIVE_NAME } from '../src/config.mjs';

// Explicit allowlist: never package .local, userData, captured URLs or keys.
export function buildPackages(){
  const dist=path.join(ROOT,'dist');fs.mkdirSync(dist,{recursive:true});
  const staging=fs.mkdtempSync(path.join(os.tmpdir(),'video-saver-package-'));
  try{
    const ext=path.join(staging,'小红书视频下载插件');
    fs.cpSync(path.join(ROOT,'extension/xiaohongshu'),ext,{recursive:true});
    const next=path.join(staging,XHS_ARCHIVE_NAME);
    if(process.platform==='win32') {
      const script='$ErrorActionPreference="Stop"; Compress-Archive -LiteralPath '+"'"+ext.replaceAll("'","''")+"' -DestinationPath '"+next.replaceAll("'","''")+"'";
      execFileSync('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')]);
    } else execFileSync('/usr/bin/zip',['-qr',next,path.basename(ext)],{cwd:staging});
    const archive=path.join(dist,XHS_ARCHIVE_NAME);fs.copyFileSync(next,archive);
    return {extension:archive};
  }finally{fs.rmSync(staging,{recursive:true,force:true});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(buildPackages());
