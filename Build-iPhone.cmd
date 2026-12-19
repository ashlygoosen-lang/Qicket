@echo off
setlocal
cd /d "%~dp0"
set EAS_NO_VCS=1
set EXPO_NO_TELEMETRY=1
set "EAS=npx.cmd --yes eas-cli@28.5.0"
echo Qicket iPhone test build. Requires an Expo account and Apple Developer membership.
echo Sign in only at the Expo and Apple prompts. Never share codes in chat.
if not exist node_modules\expo\package.json call npm.cmd ci --no-audit --no-fund
if not exist node_modules\expo\package.json goto failed
call %EAS% login
if errorlevel 1 goto failed
call %EAS% init
if errorlevel 1 goto failed
echo Register your iPhone using the website option and finish registration before building.
call %EAS% device:create
if errorlevel 1 goto failed
echo Continue when registration is complete. The project will be sent to Expo for signing and building.
pause
call %EAS% build --platform ios --profile preview --wait
if errorlevel 1 goto failed
echo Open the Expo build link in Safari on the registered iPhone and choose Install.
pause
exit /b 0
:failed
echo Build stopped. Review the message above before retrying.
pause
exit /b 1
