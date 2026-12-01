package it.gsl.strumenti;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TimeZone;
import java.util.logging.Logger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Indice ordinato degli articoli dei codici e dei testi collegati, ricavato dall'elenco degli articoli che il sito
 * di Normattiva mostra per ciascun atto (stesso metodo di strumenti-dati/genera_indici_codici.py).
 * Il server lo rifà ogni settimana e su richiesta del gestore, così gli articoli inseriti da nuove leggi
 * (per esempio un nuovo «bis») compaiono tra gli articoli vicini e nei pulsanti ‹ › della pagina.
 */
final class IndiceCodici {
    private static final Logger LOG = Logger.getLogger(IndiceCodici.class.getName());
    /** Chiave usata dalla pagina -> URN dell'atto (con «:N» se il testo è l'allegato N dell'atto). */
    static final Map<String, String> TESTI = new LinkedHashMap<String, String>();
    static {
        TESTI.put("cc", "regio.decreto:1942-03-16;262:2");
        TESTI.put("ccprel", "regio.decreto:1942-03-16;262:1");
        TESTI.put("ccatt", "regio.decreto:1942-03-30;318:1");
        TESTI.put("cpc", "regio.decreto:1940-10-28;1443:1");
        TESTI.put("cpcatt", "regio.decreto:1941-12-18;1368:1");
        TESTI.put("cp", "regio.decreto:1930-10-19;1398:1");
        TESTI.put("cpcoord", "regio.decreto:1931-05-28;601");
        TESTI.put("cpp", "decreto.del.presidente.della.repubblica:1988-09-22;447");
        TESTI.put("cppatt", "decreto.legislativo:1989-07-28;271:1");
        TESTI.put("appalti", "decreto.legislativo:2023-03-31;36");
        TESTI.put("strada", "decreto.legislativo:1992-04-30;285");
        TESTI.put("cdsreg", "decreto.del.presidente.della.repubblica:1992-12-16;495");
        TESTI.put("consumo", "decreto.legislativo:2005-09-06;206");
        TESTI.put("cost", "costituzione:1947-12-27");
        TESTI.put("cpa", "decreto.legislativo:2010-07-02;104:2");
        TESTI.put("cpaatt", "decreto.legislativo:2010-07-02;104:3");
        TESTI.put("cpatrans", "decreto.legislativo:2010-07-02;104:4");
        TESTI.put("crisi", "decreto.legislativo:2019-01-12;14");
        TESTI.put("nav", "regio.decreto:1942-03-30;327:1");
        TESTI.put("navreg", "decreto.del.presidente.della.repubblica:1952-02-15;328:1");
        TESTI.put("privacy", "decreto.legislativo:2003-06-30;196");
        TESTI.put("assic", "decreto.legislativo:2005-09-07;209");
    }
    private static final Pattern VOCE = Pattern.compile("showArticle\\('([^']+)', this\\);\" class=\"numero_articolo\">([^<]+)<");
    private static final Pattern ETICHETTA = Pattern.compile("^(?:art\\.\\s*)?(\\d+)\\s*[- ]?\\s*([a-z]*)\\s*(?:\\.\\s*(\\d+))?\\s*$");

    private IndiceCodici() { }

    /** Contenuto JSON dell'indice salvato dal server, o null se non c'è ancora. */
    static String leggi(Path file) {
        try { return Files.isRegularFile(file) ? new String(Files.readAllBytes(file), StandardCharsets.UTF_8) : null; } catch (IOException e) { return null; }
    }

    /** true se l'indice manca o ha più di sei giorni. */
    static boolean daAggiornare(Path file) {
        try { return !Files.isRegularFile(file) || System.currentTimeMillis() - Files.getLastModifiedTime(file).toMillis() > 6L * 24 * 3600 * 1000; }
        catch (IOException e) { return true; }
    }

    /** Rifà l'indice di tutti i testi; per un testo che non riesce resta quello precedente. */
    @SuppressWarnings("unchecked")
    static synchronized Map<String, Object> aggiorna(Path file, int timeoutSecondi) {
        Map<String, Object> vecchi = new HashMap<String, Object>();
        String prec = leggi(file);
        if (prec != null) try { Object c = Json.oggetto(prec).get("codici"); if (c instanceof Map) vecchi.putAll((Map<String, Object>) c); } catch (Exception e) { /* indice illeggibile: si rifà */ }
        Map<String, Object> codici = new LinkedHashMap<String, Object>();
        List<String> errori = new ArrayList<String>();
        int nuovi = 0;
        for (Map.Entry<String, String> t : TESTI.entrySet()) {
            try {
                List<String> ids = articoli(scarica("https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:" + t.getValue(), timeoutSecondi), t.getValue());
                if (ids.size() < 2) throw new IOException("indice troppo corto (" + ids.size() + " articoli)");
                Object v = vecchi.get(t.getKey());
                if (v instanceof List) for (String id : ids) if (!((List<Object>) v).contains(id)) nuovi++;
                codici.put(t.getKey(), ids);
            } catch (IOException e) {
                errori.add(t.getKey() + ": " + e.getMessage());
                if (vecchi.containsKey(t.getKey())) codici.put(t.getKey(), vecchi.get(t.getKey()));
            }
        }
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd"); f.setTimeZone(TimeZone.getTimeZone("Europe/Rome"));
        o.put("aggiornato", f.format(new Date())); o.put("fonte", "Normattiva, elenco degli articoli di ciascun atto"); o.put("codici", codici);
        if (!codici.isEmpty()) {
            try {
                Files.createDirectories(file.getParent());
                Path tmp = file.resolveSibling(file.getFileName() + ".tmp");
                Files.write(tmp, Json.scrivi(o).getBytes(StandardCharsets.UTF_8));
                Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
            } catch (IOException e) { errori.add("salvataggio: " + e.getMessage()); }
        }
        Map<String, Object> esito = new LinkedHashMap<String, Object>();
        if (errori.isEmpty()) StatoFonti.ok("indice"); else StatoFonti.errore("indice", String.join("; ", errori));
        esito.put("aggiornato", o.get("aggiornato")); esito.put("testi", codici.size()); esito.put("articoliNuovi", nuovi); esito.put("errori", errori);
        LOG.info("Strumenti forensi: indice dei codici aggiornato (" + codici.size() + " testi, " + nuovi + " articoli nuovi" + (errori.isEmpty() ? "" : ", errori: " + errori) + ")");
        return esito;
    }

    /** Articoli del testo nell'ordine dell'indice: si tiene la parte dell'atto indicata dall'URN («:N»), o la più ampia. */
    static List<String> articoli(String pagina, String urn) {
        List<String[]> voci = new ArrayList<String[]>();
        Matcher m = VOCE.matcher(pagina);
        while (m.find()) {
            String u = m.group(1).replace("&amp;", "&"), e = m.group(2).replace("&nbsp;", " ").trim();
            if (u.contains("art.idGruppo=0&")) continue;                       // decreto di approvazione
            String id = id(e); if (id == null) continue;
            Matcher t = Pattern.compile("art\\.flagTipoArticolo=(-?\\d+)").matcher(u);
            voci.add(new String[] { t.find() ? t.group(1) : "", id });
        }
        String tipo;
        Matcher parte = Pattern.compile(":(\\d+)$").matcher(urn);
        if (parte.find()) tipo = parte.group(1);
        else {                                                                  // senza «:N»: la parte con più articoli
            Map<String, Integer> conta = new HashMap<String, Integer>();
            for (String[] v : voci) conta.put(v[0], (conta.containsKey(v[0]) ? conta.get(v[0]) : 0) + 1);
            tipo = null; int max = -1;
            for (Map.Entry<String, Integer> c : conta.entrySet()) if (c.getValue() > max) { max = c.getValue(); tipo = c.getKey(); }
        }
        List<String> ids = new ArrayList<String>();
        for (String[] v : voci) if (v[0].equals(tipo) && !ids.contains(v[1])) ids.add(v[1]);
        return ids;
    }

    static String id(String etichetta) {
        Matcher m = ETICHETTA.matcher(etichetta.toLowerCase());
        if (!m.matches()) return null;
        return m.group(1) + m.group(2) + (m.group(3) != null ? "." + m.group(3) : "");
    }

    private static String scarica(String url, int timeoutSecondi) throws IOException {
        Map<String, String> cookie = new LinkedHashMap<String, String>();
        for (int salti = 0; salti < 6; salti++) {
            HttpURLConnection h = Rete.prepara((HttpURLConnection) new URL(url).openConnection());
            h.setInstanceFollowRedirects(false);
            h.setConnectTimeout(timeoutSecondi * 1000); h.setReadTimeout(Math.max(timeoutSecondi, 120) * 1000);
            h.setRequestProperty("User-Agent", "strumenti-forensi/1.0");
            if (!cookie.isEmpty()) {
                StringBuilder b = new StringBuilder();
                for (Map.Entry<String, String> c : cookie.entrySet()) b.append(b.length() > 0 ? "; " : "").append(c.getKey()).append('=').append(c.getValue());
                h.setRequestProperty("Cookie", b.toString());
            }
            int st = h.getResponseCode();
            List<String> sc = h.getHeaderFields().get("Set-Cookie");
            if (sc != null) for (String c : sc) { String p = c.split(";", 2)[0]; int i = p.indexOf('='); if (i > 0) cookie.put(p.substring(0, i).trim(), p.substring(i + 1).trim()); }
            if (st >= 300 && st < 400 && h.getHeaderField("Location") != null) { url = new URL(new URL(url), h.getHeaderField("Location")).toString(); h.disconnect(); continue; }
            if (st != 200) { h.disconnect(); throw new IOException("Normattiva ha risposto " + st); }
            StringBuilder b = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(h.getInputStream(), StandardCharsets.UTF_8))) {
                char[] buf = new char[16384]; int n;
                while ((n = r.read(buf)) > 0) { b.append(buf, 0, n); if (b.length() > 30 << 20) break; }
            } finally { h.disconnect(); }
            return b.toString();
        }
        throw new IOException("troppi reindirizzamenti da Normattiva");
    }
}
