#!/bin/sh
# Prepara la cartella della prova locale in prova-locale/dist/strumenti-forensi-prova (serve Maven per scaricare Tomcat 9 incorporato).
set -e
cd "$(dirname "$0")"
D=dist/strumenti-forensi-prova
rm -rf dist && mkdir -p "$D/lib" "$D/app/WEB-INF/lib" build
mvn -q dependency:copy-dependencies -DoutputDirectory="$D/lib"
javac -source 8 -target 8 -d build -cp "$D/lib/*" src/it/gsl/prova/ProvaLocale.java 2>/dev/null || javac -d build -cp "$D/lib/*" src/it/gsl/prova/ProvaLocale.java
CP=$(cd "$D" && ls lib/*.jar | tr '\n' ' ')
printf "Main-Class: it.gsl.prova.ProvaLocale\nClass-Path: %s\n" "$CP" > build/manifest.txt
jar cfm "$D/avvio.jar" build/manifest.txt -C build it
cp -r ../web/strumenti "$D/app/"
cp ../java/dist/strumenti-forensi-1.0.0.jar ../java/dist/librerie/*.jar "$D/app/WEB-INF/lib/"
cp web.xml "$D/app/WEB-INF/web.xml"; cp index.html "$D/app/index.html"
cp avvia-windows.bat avvia-mac.command LEGGIMI-PROVA.txt "$D/"
rm -rf build
echo "Pronto: $D"
