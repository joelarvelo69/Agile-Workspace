@echo off
setlocal
cd /d "%~dp0"
title Agile Workspace - Red local
where node >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js 22 o posterior desde https://nodejs.org/
  pause
  exit /b 1
)
node -e "if(22 > Number(process.versions.node.split('.')[0])) process.exit(1)"
if errorlevel 1 (
  echo Necesitas Node.js 22 o posterior.
  pause
  exit /b 1
)
echo ATENCION: este modo escucha en tu red local mediante HTTP sin cifrado.
echo Utilizalo solamente en una red privada autorizada con datos de prueba.
choice /C SN /M "Deseas continuar"
if errorlevel 2 exit /b 0
set "HOST=0.0.0.0"
set "PORT=3030"
echo Tu direccion IPv4 local puede consultarse con ipconfig.
echo Facilitador: abre http://127.0.0.1:3030
node server.mjs
pause
