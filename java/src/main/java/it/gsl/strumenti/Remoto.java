package it.gsl.strumenti;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Richieste a Normattiva (testo degli articoli dei codici) e a GLEIF (banca dati pubblica dei codici LEI) fatte dal
 * server per conto della pagina, così i computer degli utenti non devono raggiungere siti esterni.
 * Le risposte restano in memoria per qualche ora: se più persone aprono lo stesso articolo la risposta è immediata.
 */
final class Remoto {
    private static final String NORMATTIVA = "https://api.normattiva.it/t/normattiva.api/bff-opendata/v1/api/v1/atto/dettaglio-atto-urn";
    private static final String GLEIF = "https://api.gleif.org/api/v1";
    private static final long DURATA = 6L * 3600 * 1000;
    private static final Map<String, Object[]> CACHE = Collections.synchronizedMap(new LinkedHashMap<String, Object[]>(64, 0.75f, true) {
        private static final long serialVersionUID = 1L;
        @Override protected boolean removeEldestEntry(Map.Entry<String, Object[]> e) { return size() > 2000; }
    });

    private Remoto() { }

    /** Testo di un articolo da Normattiva (JSON originale); riprova fino a tre volte se il servizio è momentaneamente in errore. */
    static String normattiva(String urn, int timeoutSecondi) throws IOException {
        String k = "nt:" + urn, c = daCache(k);
        if (c != null) return c;
        Map<String, Object> corpo = new LinkedHashMap<String, Object>(); corpo.put("urn", urn);
        IOException ultimo = null;
        for (int n = 0; n < 4; n++) {
            try {
                String r = chiama(NORMATTIVA, Json.scrivi(corpo), "application/json", timeoutSecondi);
                if (r == null) r = "{\"data\":{}}";   // articolo inesistente (risposta 404): la pagina lo tratta come assente
                CACHE.put(k, new Object[] { System.currentTimeMillis(), r });
                return r;
            } catch (Errore5xx e) {
                ultimo = e;
                try { Thread.sleep(1200L * (n + 1)); } catch (InterruptedException x) { Thread.currentThread().interrupt(); break; }
            }
        }
        throw ultimo;
    }

    /** Risposta di GLEIF per il percorso indicato; null se GLEIF risponde 404 (nessun dato). */
    static String gleif(String percorso, int timeoutSecondi) throws IOException {
        String k = "gl:" + percorso, c = daCache(k);
        if (c != null) return c.isEmpty() ? null : c;
        String q = percorso.replace("[", "%5B").replace("]", "%5D").replace(" ", "%20");
        String r = chiama(GLEIF + q, null, "application/vnd.api+json", timeoutSecondi);
        CACHE.put(k, new Object[] { System.currentTimeMillis(), r == null ? "" : r });
        return r;
    }

    private static String daCache(String k) {
        Object[] v = CACHE.get(k);
        if (v == null) return null;
        if (System.currentTimeMillis() - (Long) v[0] > DURATA) { CACHE.remove(k); return null; }
        return (String) v[1];
    }

    static final class Errore5xx extends IOException {
        private static final long serialVersionUID = 1L;
        Errore5xx(String m) { super(m); }
    }

    /** GET (corpo null) o POST JSON; null se la risposta è 404. */
    private static String chiama(String url, String corpo, String accept, int timeoutSecondi) throws IOException {
        HttpURLConnection h = Rete.prepara((HttpURLConnection) new URL(url).openConnection());
        h.setConnectTimeout(timeoutSecondi * 1000); h.setReadTimeout(timeoutSecondi * 1000);
        h.setRequestProperty("Accept", accept);
        h.setRequestProperty("User-Agent", "strumenti-forensi/1.0");
        if (corpo != null) {
            h.setRequestMethod("POST"); h.setDoOutput(true);
            h.setRequestProperty("Content-Type", "application/json");
            try (OutputStream o = h.getOutputStream()) { o.write(corpo.getBytes(StandardCharsets.UTF_8)); }
        }
        int st = h.getResponseCode();
        StringBuilder b = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(st >= 400 ? h.getErrorStream() : h.getInputStream(), StandardCharsets.UTF_8))) {
            char[] buf = new char[8192]; int n;
            while ((n = r.read(buf)) > 0) { b.append(buf, 0, n); if (b.length() > 8 << 20) break; }
        } catch (NullPointerException e) { /* nessun corpo */ } finally { h.disconnect(); }
        if (st == 404) return null;
        if (st >= 500) throw new Errore5xx("il servizio ha risposto " + st);
        if (st != 200) throw new IOException("il servizio ha risposto " + st);
        return b.toString();
    }
}
