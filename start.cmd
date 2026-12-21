@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

if not defined PORT set "PORT=4173"
set "SITE=http://127.0.0.1:%PORT%/"
set "DSH_RUNTIME=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies"
set "NODE_EXE="
set "PY_EXE="

where node >nul 2>nul
if not errorlevel 1 set "NODE_EXE=node"
if not defined NODE_EXE if exist "%DSH_RUNTIME%\node\bin\node.exe" set "NODE_EXE=%DSH_RUNTIME%\node\bin\node.exe"

if defined NODE_EXE (
  echo 音记正在打开，稍后会自动启动浏览器。
  echo 如果没有自动打开，请访问：%SITE%
  "%NODE_EXE%" scripts\serve.mjs --open
  goto :eof
)

where python >nul 2>nul
if not errorlevel 1 set "PY_EXE=python"
if not defined PY_EXE if exist "%DSH_RUNTIME%\python\python.exe" set "PY_EXE=%DSH_RUNTIME%\python\python.exe"

if defined PY_EXE (
  echo 音记已经准备好：%SITE%
  echo 按 Ctrl+C 可以关闭本地服务。
  start "" "%SITE%"
  "%PY_EXE%" -m http.server %PORT% --bind 127.0.0.1
  goto :eof
)

echo.
echo 没有找到 Node.js 或 Python，无法启动本地预览服务器。
echo 请先安装 Node.js，或在项目目录执行：python -m http.server 4173
echo.
pause
