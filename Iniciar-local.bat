@echo off
setlocal
cd /d "%~dp0"
title Agile Workspace - Local
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js no esta instalado. Instala Node.js 22 LTS o posterior desde https://nodejs.org/
  pause
  exit /b 1
)
node -e "if(22 > Number(process.versions.node.split('.')[0])) process.exit(1)"
if errorlevel 1 (
  echo Necesitas Node.js 22 o posterior.
  pause
  exit /b 1
)
set "HOST=127.0.0.1"
set "PORT=3030"
echo Abre http://127.0.0.1:3030 en tu navegador cuando veas la clave.
echo Manten abierta esta ventana. Ctrl+C detiene el servidor.
node server.mjs
pause
