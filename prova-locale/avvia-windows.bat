@echo off
title Strumenti forensi - prova locale
cd /d "%~dp0"

if not exist "avvio.jar" goto nonestratto
if not exist "lib" goto nonestratto

where java >nul 2>nul
if errorlevel 1 goto nojava

echo Avvio della prova locale in corso...
echo.
java -jar avvio.jar
echo.
echo La prova si e' fermata. Se sopra compare un errore, copialo e invialo per assistenza.
pause
exit /b

:nonestratto
echo Il file zip non e' stato estratto.
echo Fai clic destro sul file zip, scegli "Estrai tutto", poi apri la cartella estratta
echo e fai doppio clic su avvia-windows.bat.
pause
exit /b

:nojava
echo Java non e' installato su questo computer.
echo Installalo da https://adoptium.net - Temurin 21 LTS - e poi riprova.
pause
exit /b
