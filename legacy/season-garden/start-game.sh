#!/usr/bin/env sh
# 《四季庭院》本地预览启动脚本（macOS / Linux）
set -eu
cd "$(dirname "$0")"
PORT="${PORT:-4173}"

if command -v node >/dev/null 2>&1; then
  exec node scripts/serve.mjs --open
fi

if command -v python3 >/dev/null 2>&1; then
  echo "四季庭院已经开门：http://127.0.0.1:${PORT}"
  exec python3 -m http.server "${PORT}" --bind 127.0.0.1
fi

echo "没有找到 Node.js 或 Python 3。请先安装其中之一，再运行本脚本。"
exit 1
