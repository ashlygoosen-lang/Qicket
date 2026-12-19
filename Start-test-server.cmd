@echo off
setlocal
cd /d "%~dp0"
echo Qicket test server for trusted private Wi-Fi only.
echo This connection is unencrypted. Use disposable accounts and non-sensitive videos.
echo Other devices on this network may register and use enabled features.
echo Close this window to stop serving. Data remains in the data folder.
set "HOST="
set /p "HOST=Enter private LAN address or leave blank for localhost: "
set "PORT=4000"
set "DAILY_AI_LIMIT=0"
node launch.mjs --wifi
pause

