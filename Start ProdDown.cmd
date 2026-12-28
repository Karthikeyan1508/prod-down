@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 and run this launcher again.
  pause
  exit /b 1
)
if not exist "node_modules\express\package.json" (
  call npm.cmd ci --no-fund --no-audit
  if errorlevel 1 goto fail
)
if not exist "dist\index.html" (
  call npm.cmd run build
  if errorlevel 1 goto fail
)
node.exe server.mjs
if errorlevel 1 goto fail
exit /b 0
:fail
echo Unable to start. Check the message above. Another open server might already be using the port.
pause
exit /b 1
