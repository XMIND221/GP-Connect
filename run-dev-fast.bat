@echo off
cd /d "%~dp0"
echo [GP Connect] Verifications + Expo (sans npm install)
call npm run go
if errorlevel 1 pause
exit /b %errorlevel%
