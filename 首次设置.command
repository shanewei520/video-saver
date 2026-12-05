#!/bin/zsh
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
print "首次设置将安装本机生成的域名受限证书，并备份、启用视频号自动代理。"
print "仅处理 channels.weixin.qq.com、liteapp.weixin.qq.com、res.wx.qq.com。"
print "请先保持下载器运行。若有 Clash/VPN 系统代理，请先退出该模式。"
if ! curl -fsS --max-time 2 http://127.0.0.1:19865/health >/dev/null; then
  print "下载器尚未运行，请先双击“启动下载器.command”。"
  read "?按回车关闭…"
  exit 1
fi
node scripts/mac-setup.mjs preflight && node scripts/mac-setup.mjs trust && node scripts/mac-setup.mjs enable
read "?按回车关闭…"
