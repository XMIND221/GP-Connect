@echo off
cd /d "%~dp0.."
echo [SamaGP] Installation des dependances...
call npm install
if errorlevel 1 exit /b 1
echo [SamaGP] Assets PNG...
call node scripts\create-assets.js
echo [SamaGP] Alignement Expo...
if exist "node_modules\expo\bin\cli" (
  call node node_modules\expo\bin\cli install --fix
) else (
  echo Expo introuvable : verifiez que npm install a reussi.
  exit /b 1
)
echo [SamaGP] Termine. Lancez : npx expo start
pause
