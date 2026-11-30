#!/bin/sh
# Strumenti forensi - prova locale (Mac e Linux)
cd "$(dirname "$0")"
if ! command -v java >/dev/null 2>&1; then echo "Java non è installato: installalo da https://adoptium.net (versione 17 o 21) e riprova."; read x; exit 1; fi
java -jar avvio.jar
