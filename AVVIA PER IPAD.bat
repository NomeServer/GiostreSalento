@echo off
setlocal EnableDelayedExpansion
title Giostre Salento - server per iPad
cd /d "%~dp0"
rem Fa girare il gioco su questo PC e lo rende raggiungibile dall'iPad sulla stessa rete Wi-Fi.
rem Sull'iPad non si installa niente: si apre Safari all'indirizzo che compare qui sotto.

rem 1) Node.js (serve al PC per fare da server)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js non c'e': lo installo con winget...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  set "PATH=%PATH%;%ProgramFiles%\nodejs"
  where node >nul 2>nul
  if errorlevel 1 (
    echo.
    echo Non sono riuscito a installare Node.js. Scaricalo da https://nodejs.org ^(versione LTS^), poi rilancia questo file.
    pause
    exit /b 1
  )
)

rem 2) librerie del server (solo "ws", gia' elencata in package.json)
if not exist "node_modules\ws\package.json" (
  echo Installo le librerie del server...
  call npm install --omit=dev --no-audit --no-fund
)

rem 3) permesso nel firewall di Windows per la porta 8080 (chiede l'amministratore solo la prima volta)
netsh advfirewall firewall show rule name="Giostre Salento 8080" >nul 2>nul
if errorlevel 1 (
  echo Apro la porta 8080 nel firewall ^(conferma la richiesta di Windows^)...
  powershell -NoProfile -Command "Start-Process netsh -Verb RunAs -Wait -ArgumentList 'advfirewall firewall add rule name=\"Giostre Salento 8080\" dir=in action=allow protocol=TCP localport=8080 profile=private'" >nul 2>nul
)

rem 4) indirizzi da aprire sull'iPad
echo.
echo ================================================================
echo   Sull'iPad ^(stesso Wi-Fi di questo PC^) apri Safari e scrivi:
for /f "usebackq delims=" %%A in (`powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 | ? { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.PrefixOrigin -ne 'WellKnown' -and $_.InterfaceAlias -notlike 'vEthernet*' } | %% { $_.IPAddress }"`) do echo        http://%%A:8080/?solo
echo.
echo   Poi: Condividi ^> "Aggiungi alla schermata Home" per averlo a tutto schermo.
echo   Lascia aperta questa finestra mentre giochi ^(chiudila per spegnere^).
echo ================================================================
echo.
node server.mjs
pause
