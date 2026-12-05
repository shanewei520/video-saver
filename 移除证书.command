#!/bin/zsh
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
node scripts/stop.mjs && node scripts/mac-setup.mjs untrust
read "?按回车关闭…"
