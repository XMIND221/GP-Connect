@echo off
cd /d "%~dp0"
echo [GP Connect] Install + verifications + Expo
call npm run automate:start
if errorlevel 1 pause
exit /b %errorlevel%
