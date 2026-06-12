@echo off
set "SWACH_PRINTSERVER=C:\SwachKitchen\printserver"
cd /d "%SWACH_PRINTSERVER%"
where pm2 >nul 2>nul
if %ERRORLEVEL% EQU 0 (
  pm2 start server.js --name swach-printserver --time
  pm2 save
  exit /b 0
)
start "" /B node server.js
exit /b 0
