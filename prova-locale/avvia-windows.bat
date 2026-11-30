@echo off
title Strumenti forensi - prova locale
cd /d "%~dp0"
where java >nul 2>nul
if errorlevel 1 (
  echo Java non e' installato. Installalo da https://adoptium.net (versione 17 o 21) e riprova.
  pause
  exit /b 1
)
java -jar avvio.jar
pause
