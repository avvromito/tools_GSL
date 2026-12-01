package it.gsl.strumenti;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.TimeZone;

/**
 * Ricerca del CAP di un indirizzo con il servizio Geocoding di Openapi (POST https://geocoding.openapi.it/geocode).
 * Il token resta sul server: si legge dalla variabile d'ambiente STRUMENTI_OPENAPI_TOKEN o dal file indicato
 * in configurazione (predefinito: openapi-token.txt nella cartella dei dati). Il servizio è gratuito fino a
 * 1000 richieste al mese: il contatore mensile è salvato nella cartella dei dati e, raggiunto il limite,
 * la risposta è «esaurito» e la pagina usa la fonte gratuita (OpenStreetMap).
 */
final class Geocoding {
    private final Path fileToken, fileConteggio;
    private final int limite, timeoutSecondi;

    Geocoding(Path fileToken, Path fileConteggio, int limite, int timeoutSecondi) {
        this.fileToken = fileToken; this.fileConteggio = fileConteggio; this.limite = limite; this.timeoutSecondi = timeoutSecondi;
    }

    boolean configurato() { String t = token(); return t != null && !t.isEmpty(); }

    private String token() {
        String t = System.getenv("STRUMENTI_OPENAPI_TOKEN");
        if (t != null && !t.trim().isEmpty()) return t.trim();
        try { if (Files.isRegularFile(fileToken)) return new String(Files.readAllBytes(fileToken), StandardCharsets.UTF_8).trim(); } catch (IOException e) { /* nessun token */ }
        return "";
    }

    private static String mese() {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM"); f.setTimeZone(TimeZone.getTimeZone("Europe/Rome"));
        return f.format(new Date());
    }

    /** Richieste già usate nel mese corrente. */
    private int usate() {
        try {
            if (!Files.isRegularFile(fileConteggio)) return 0;
            Map<String, Object> j = Json.oggetto(new String(Files.readAllBytes(fileConteggio), StandardCharsets.UTF_8));
            if (!mese().equals(String.valueOf(j.get("mese")))) return 0;
            Object n = j.get("usate"); return n instanceof Number ? ((Number) n).intValue() : Integer.parseInt(String.valueOf(n));
        } catch (Exception e) { return 0; }
    }

    private void salva(int n) throws IOException {
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("mese", mese()); o.put("usate", n); o.put("limite", limite);
        Path tmp = fileConteggio.resolveSibling(fileConteggio.getFileName() + ".tmp");
        Files.write(tmp, Json.scrivi(o).getBytes(StandardCharsets.UTF_8));
        Files.move(tmp, fileConteggio, StandardCopyOption.REPLACE_EXISTING);
    }

    /** Prenota una richiesta: false se il limite mensile è raggiunto. */
    private synchronized int prenota() throws IOException {
        int n = usate();
        if (n >= limite) return -1;
        salva(n + 1);
        return n + 1;
    }

    Map<String, Object> cerca(String indirizzo) throws IOException {
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("limite", limite);
        String tk = token();
        if (tk.isEmpty()) { o.put("stato", "non_configurato"); return o; }
        int n = prenota();
        if (n < 0) { o.put("stato", "esaurito"); o.put("usate", limite); return o; }
        o.put("usate", n);
        HttpURLConnection c = Rete.prepara((HttpURLConnection) new URL("https://geocoding.openapi.it/geocode").openConnection());
        c.setConnectTimeout(timeoutSecondi * 1000); c.setReadTimeout(timeoutSecondi * 1000);
        c.setRequestMethod("POST"); c.setDoOutput(true);
        c.setRequestProperty("Authorization", "Bearer " + tk);
        c.setRequestProperty("Content-Type", "application/json");
        c.setRequestProperty("Accept", "application/json");
        Map<String, Object> corpo = new LinkedHashMap<String, Object>(); corpo.put("address", indirizzo);
        try (OutputStream out = c.getOutputStream()) { out.write(Json.scrivi(corpo).getBytes(StandardCharsets.UTF_8)); }
        int st = c.getResponseCode();
        StringBuilder b = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(st >= 400 ? c.getErrorStream() : c.getInputStream(), StandardCharsets.UTF_8))) {
            char[] buf = new char[4096]; int k;
            while ((k = r.read(buf)) > 0) { b.append(buf, 0, k); if (b.length() > 262144) break; }
        } catch (NullPointerException e) { /* nessun corpo */ } finally { c.disconnect(); }
        if (st == 401 || st == 403) { o.put("stato", "non_autorizzato"); o.put("messaggio", "token non valido o senza l'autorizzazione POST:geocoding.openapi.it/geocode"); return o; }
        if (st == 402 || st == 429) { o.put("stato", "esaurito"); return o; }
        if (st == 404) { o.put("stato", "non_trovato"); return o; }
        if (st != 200) throw new IOException("Openapi ha risposto " + st);
        Map<String, Object> j = Json.oggetto(b.toString());
        Object el = j.get("elements");
        if (el instanceof java.util.List && !((java.util.List<?>) el).isEmpty()) el = ((java.util.List<?>) el).get(0);
        if (!(el instanceof Map)) { o.put("stato", "non_trovato"); return o; }
        Object e = ((Map<?, ?>) el).get("element");
        if (!(e instanceof Map)) e = el;
        Map<?, ?> m = (Map<?, ?>) e;
        o.put("stato", "ok");
        o.put("cap", testo(m.get("postalCode")));
        o.put("via", testo(m.get("streetName")));
        o.put("civico", testo(m.get("streetNumber")));
        o.put("comune", testo(m.get("locality")));
        o.put("zona", testo(m.get("subLocality")));
        Object lv = m.get("adminLevels");
        if (lv instanceof Map) { Object p = ((Map<?, ?>) lv).get("2"); if (p instanceof Map) o.put("prov", testo(((Map<?, ?>) p).get("code"))); }
        o.put("lat", m.get("latitude")); o.put("lon", m.get("longitude"));
        o.put("fornitore", testo(m.get("providedBy")));
        return o;
    }

    private static String testo(Object x) { String s = x == null ? "" : x.toString().trim(); return s.equals("null") ? "" : s; }
}
