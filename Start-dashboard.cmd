@echo off
setlocal
cd /d "%~dp0"
node --env-file-if-exists=.env.server launch.mjs
pause
