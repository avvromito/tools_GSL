package it.gsl.strumenti;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.TimeZone;

/** Verifica di una partita IVA nell'archivio VIES della Commissione europea (servizio REST pubblico). */
final class Vies {
    private Vies() { }

    static Map<String, Object> verifica(String paese, String numero, int timeoutSecondi) throws IOException {
        URL u = new URL("https://ec.europa.eu/taxation_customs/vies/rest-api/ms/" + paese + "/vat/" + numero);
        HttpURLConnection c = Rete.prepara((HttpURLConnection) u.openConnection());
        c.setConnectTimeout(timeoutSecondi * 1000);
        c.setReadTimeout(timeoutSecondi * 1000);
        c.setRequestProperty("Accept", "application/json");
        c.setRequestProperty("User-Agent", "strumenti-forensi/1.0");
        int st = c.getResponseCode();
        StringBuilder b = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(st >= 400 ? c.getErrorStream() : c.getInputStream(), StandardCharsets.UTF_8))) {
            char[] buf = new char[4096]; int n;
            while ((n = r.read(buf)) > 0) { b.append(buf, 0, n); if (b.length() > 65536) break; }
        } catch (NullPointerException e) { /* nessun corpo */ } finally { c.disconnect(); }
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        SimpleDateFormat f = new SimpleDateFormat("dd/MM/yyyy HH:mm");
        f.setTimeZone(TimeZone.getTimeZone("Europe/Rome"));
        o.put("data", f.format(new Date()));
        if (st != 200) throw new IOException("risposta " + st);
        Map<String, Object> j = Json.oggetto(b.toString());
        Object valido = j.get("isValid");
        String errore = testo(j.get("userError"));
        if (!(valido instanceof Boolean) && !errore.isEmpty() && !errore.equals("VALID") && !errore.equals("INVALID")) {
            o.put("errore", "il servizio VIES ha risposto «" + errore + "» (lo Stato membro può essere momentaneamente non disponibile)");
            return o;
        }
        o.put("valido", Boolean.TRUE.equals(valido));
        String nome = testo(j.get("name")), ind = testo(j.get("address")).replace('\n', ' ').trim();
        o.put("nome", nome.equals("---") ? "" : nome);
        o.put("indirizzo", ind.equals("---") ? "" : ind.replaceAll("\\s+", " "));
        return o;
    }

    private static String testo(Object x) { return x == null ? "" : x.toString().trim(); }
}
