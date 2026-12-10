@echo off
setlocal EnableDelayedExpansion
rem Avvia Giostre Salento Simulatore a schermo intero (usa Edge, Chrome o Brave: nessuna installazione)
set "DIR=%~dp0"
set "URL=file:///!DIR:\=/!index.html"
set "URL=!URL: =%%20!"
set "B="
for %%B in ("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%ProgramFiles%\BraveSoftware\Brave-Browser\Application\brave.exe") do if not defined B if exist %%B set "B=%%~B"
if not defined B (
  start "" "%DIR%index.html"
  exit /b
)
if defined CDS_PROVA (
  echo "!B!" --app="!URL!"
  exit /b
)
start "" "!B!" --app="!URL!" --start-fullscreen --no-first-run --no-default-browser-check --autoplay-policy=no-user-gesture-required --ignore-gpu-blocklist --auto-accept-camera-and-microphone-capture --allow-file-access-from-files --user-data-dir="%LOCALAPPDATA%\CrazyDanceSimulator"
