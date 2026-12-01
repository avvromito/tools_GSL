package it.gsl.strumenti;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Consultazione del servizio pubblico dell'Agenzia delle Entrate «Calcolo degli importi per la tassazione degli atti
 * giudiziari» (accesso libero, senza credenziali): importi liquidati per la registrazione di un provvedimento.
 * Il servizio è un modulo in tre passaggi (ufficio, estremi del provvedimento, risultato) con sessione a cookie.
 */
final class Tassazione {
    private static final String BASE = "https://www1.agenziaentrate.gov.it/servizi/tassazioneattigiudiziari/registrazione.htm";
    private static final long GIORNO = 24L * 3600 * 1000;
    private static final Map<String, Object[]> CACHE = Collections.synchronizedMap(new LinkedHashMap<String, Object[]>());

    private Tassazione() { }

    /** Elenco degli uffici: [[codice, nome], …] (in memoria per un giorno). */
    @SuppressWarnings("unchecked")
    static List<List<String>> uffici(int timeoutSecondi) throws IOException {
        Object[] c = CACHE.get("uffici");
        if (c != null && System.currentTimeMillis() - (Long) c[0] < GIORNO) return (List<List<String>>) c[1];
        Sessione s = new Sessione(timeoutSecondi);
        List<List<String>> l = opzioni(s.get(BASE + "?passo=0"), "ufficio");
        if (l.isEmpty()) throw new IOException("elenco degli uffici non disponibile");
        CACHE.put("uffici", new Object[] { System.currentTimeMillis(), l });
        return l;
    }

    /** Enti emittenti, anni e tipi di provvedimento per un ufficio (in memoria per un giorno). */
    @SuppressWarnings("unchecked")
    static Map<String, Object> estremi(String ufficio, int timeoutSecondi) throws IOException {
        Object[] c = CACHE.get("u:" + ufficio);
        if (c != null && System.currentTimeMillis() - (Long) c[0] < GIORNO) return (Map<String, Object>) c[1];
        Sessione s = new Sessione(timeoutSecondi);
        s.get(BASE + "?passo=0");
        String h = s.post(BASE + "?action=scegliufficio", "ufficio=" + enc(ufficio));
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("enti", opzioni(h, "ente")); o.put("anni", opzioni(h, "anno")); o.put("nature", opzioni(h, "natura"));
        if (((List<?>) o.get("enti")).isEmpty()) throw new IOException("ufficio non riconosciuto dal servizio");
        CACHE.put("u:" + ufficio, new Object[] { System.currentTimeMillis(), o });
        return o;
    }

    /** Importi liquidati per il provvedimento indicato. */
    static Map<String, Object> atto(String ufficio, String ente, String anno, String natura, String numero, String sub, int timeoutSecondi) throws IOException {
        Sessione s = new Sessione(timeoutSecondi);
        s.get(BASE + "?passo=0");
        s.post(BASE + "?action=scegliufficio", "ufficio=" + enc(ufficio));
        String h = s.post(BASE + "?action=scegliente", "ente=" + enc(ente) + "&anno=" + enc(anno) + "&natura=" + enc(natura) + "&numero=" + enc(numero) + "&snumero=" + enc(sub));
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        String testo = pulisci(h);
        int e = testo.indexOf("Si sono verificati i seguenti errori:");
        if (e >= 0) {
            String msg = testo.substring(e + 37).trim();
            int f = msg.indexOf("Nuova ricerca"); if (f > 0) msg = msg.substring(0, f).trim();
            o.put("stato", msg.toLowerCase().contains("non trovato") ? "non_trovato" : "errore"); o.put("messaggio", msg);
            return o;
        }
        Map<String, String> dati = new LinkedHashMap<String, String>();
        Matcher m = Pattern.compile("<span class=\"labriep\">(.*?)</span>\\s*<span class=\"valriep\">(.*?)</span>", Pattern.DOTALL).matcher(h.replaceAll("<!--.*?-->", ""));
        while (m.find()) {
            String k = pulisci(m.group(1)).replaceAll(":\\s*$", "").trim(), v = pulisci(m.group(2)).trim();
            if (!dati.containsKey(k)) dati.put(k, v);
        }
        if (dati.isEmpty()) { o.put("stato", "errore"); o.put("messaggio", "risposta del servizio non riconosciuta"); return o; }
        List<Map<String, String>> tributi = new ArrayList<Map<String, String>>();
        Matcher t = Pattern.compile("<tr>\\s*<td>([^<]*)</td>\\s*<td>([^<]*)</td>\\s*<td[^>]*>([^<]*)</td>\\s*</tr>").matcher(h);
        while (t.find()) {
            Map<String, String> x = new LinkedHashMap<String, String>();
            x.put("codice", t.group(1).trim()); x.put("descrizione", t.group(2).trim()); x.put("euro", t.group(3).trim());
            tributi.add(x);
        }
        Matcher tot = Pattern.compile("<th>Totale</th>.*?<td[^>]*class=\"eurotrib\"[^>]*>([^<]*)</td>", Pattern.DOTALL).matcher(h);
        o.put("stato", "ok"); o.put("dati", dati); o.put("tributi", tributi); o.put("totale", tot.find() ? tot.group(1).trim() : "");
        return o;
    }

    private static List<List<String>> opzioni(String h, String nome) {
        List<List<String>> l = new ArrayList<List<String>>();
        Matcher s = Pattern.compile("<select[^>]*name=\"" + nome + "\"[^>]*>(.*?)</select>", Pattern.DOTALL).matcher(h);
        if (!s.find()) return l;
        Matcher o = Pattern.compile("<option[^>]*value=\"([^\"]*)\"[^>]*>([^<]*)").matcher(s.group(1));
        while (o.find()) {
            String v = o.group(1).trim(), n = pulisci(o.group(2)).trim();
            if (!v.isEmpty()) { List<String> x = new ArrayList<String>(); x.add(v); x.add(n); l.add(x); }
        }
        return l;
    }

    private static String pulisci(String h) {
        String t = h.replaceAll("(?s)<script.*?</script>|<style.*?</style>", " ").replaceAll("<[^>]+>", " ");
        t = t.replace("&nbsp;", " ").replace("&amp;", "&").replace("&#39;", "'").replace("&quot;", "\"").replace("&agrave;", "à").replace("&egrave;", "è").replace("&ograve;", "ò").replace("&ugrave;", "ù").replace("&igrave;", "ì");
        return t.replaceAll("\\s+", " ").trim();
    }

    private static String enc(String s) {
        try { return URLEncoder.encode(s == null ? "" : s, "UTF-8"); } catch (java.io.UnsupportedEncodingException e) { throw new IllegalStateException(e); }
    }

    /** Sessione del modulo: conserva i cookie tra un passaggio e l'altro. */
    private static final class Sessione {
        private final Map<String, String> cookie = new LinkedHashMap<String, String>();
        private final int timeout;
        private String precedente = BASE + "?passo=0";
        Sessione(int timeoutSecondi) { timeout = timeoutSecondi; }

        String get(String url) throws IOException { return chiama(url, null); }
        String post(String url, String corpo) throws IOException { return chiama(url, corpo); }

        private String chiama(String url, String corpo) throws IOException {
            for (int salti = 0; salti < 5; salti++) {
                HttpURLConnection h = Rete.prepara((HttpURLConnection) new URL(url).openConnection());
                h.setInstanceFollowRedirects(false);
                h.setConnectTimeout(timeout * 1000); h.setReadTimeout(timeout * 1000);
                h.setRequestProperty("User-Agent", "Mozilla/5.0 (compatible; strumenti-forensi/1.0)");
                h.setRequestProperty("Accept", "text/html");
                h.setRequestProperty("Referer", precedente);
                if (!cookie.isEmpty()) {
                    StringBuilder b = new StringBuilder();
                    for (Map.Entry<String, String> c : cookie.entrySet()) b.append(b.length() > 0 ? "; " : "").append(c.getKey()).append('=').append(c.getValue());
                    h.setRequestProperty("Cookie", b.toString());
                }
                if (corpo != null) {
                    h.setRequestMethod("POST"); h.setDoOutput(true);
                    h.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
                    try (OutputStream o = h.getOutputStream()) { o.write(corpo.getBytes(StandardCharsets.UTF_8)); }
                }
                int st = h.getResponseCode();
                List<String> sc = h.getHeaderFields().get("Set-Cookie");
                if (sc != null) for (String c : sc) { String p = c.split(";", 2)[0]; int i = p.indexOf('='); if (i > 0) cookie.put(p.substring(0, i).trim(), p.substring(i + 1).trim()); }
                if (st >= 300 && st < 400 && h.getHeaderField("Location") != null) {
                    url = new URL(new URL(url), h.getHeaderField("Location")).toString(); corpo = null; h.disconnect(); continue;
                }
                StringBuilder b = new StringBuilder();
                try (BufferedReader r = new BufferedReader(new InputStreamReader(st >= 400 ? h.getErrorStream() : h.getInputStream(), StandardCharsets.UTF_8))) {
                    char[] buf = new char[8192]; int n;
                    while ((n = r.read(buf)) > 0) { b.append(buf, 0, n); if (b.length() > 4 << 20) break; }
                } catch (NullPointerException e) { /* nessun corpo */ } finally { h.disconnect(); }
                if (st != 200) throw new IOException("il servizio dell'Agenzia delle Entrate ha risposto " + st);
                precedente = url;
                return b.toString();
            }
            throw new IOException("troppi reindirizzamenti dal servizio dell'Agenzia delle Entrate");
        }
    }
}
