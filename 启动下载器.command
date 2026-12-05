#!/bin/zsh
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  print "需要 Node.js 22 或更新版本。请从 https://nodejs.org 安装。"
  read "?按回车关闭…"
  exit 1
fi
node scripts/launch.mjs
if [[ $? != 0 ]]; then read "?启动失败，按回车关闭…"; fi
