package it.gsl.strumenti;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.TreeMap;
import java.util.LinkedHashMap;

/**
 * Scarica i dati ufficiali:
 *  - BCE: tasso delle operazioni di rifinanziamento principali (serie giornaliera per data di variazione), da cui il tasso
 *    di ciascun semestre = tasso in vigore il 1° gennaio o il 1° luglio (D.Lgs. 231/2002, art. 5);
 *  - ISTAT: indice FOI senza tabacchi, mensile, nella base corrente.
 * Usa il proxy di sistema della JVM, se configurato (-Dhttps.proxyHost / -Dhttps.proxyPort).
 */
public class FontiUfficiali {
    private final String urlBce, urlIstat, baseIstat;
    private final int timeoutMs;

    public FontiUfficiali(String serieBce, String flussoIstat, String chiaveIstat, String baseIstat, int timeoutSecondi) {
        this.urlBce = "https://data-api.ecb.europa.eu/service/data/FM/" + serieBce + "?format=csvdata&startPeriod=";
        this.urlIstat = "https://esploradati.istat.it/SDMXWS/rest/data/" + flussoIstat + "/" + chiaveIstat + "?startPeriod=";
        this.baseIstat = baseIstat;
        this.timeoutMs = timeoutSecondi * 1000;
    }

    /** Righe {dal, tasso} per ogni semestre da {@code dal} (aaaa-mm-gg, inizio semestre) fino a oggi. */
    public List<Map<String, Object>> semestriBce(String dal) throws IOException {
        String inizio = spostaGiorni(dal, -400);
        List<String[]> righe = csv(scarica(urlBce + inizio, "text/csv"));
        if (righe.isEmpty()) throw new IOException("La BCE non ha restituito dati");
        int cT = indice(righe.get(0), "TIME_PERIOD"), cV = indice(righe.get(0), "OBS_VALUE");
        TreeMap<String, Double> serie = new TreeMap<String, Double>();
        for (int k = 1; k < righe.size(); k++) {
            String[] r = righe.get(k);
            if (r.length <= Math.max(cT, cV) || r[cV].isEmpty()) continue;
            serie.put(r[cT], Double.valueOf(r[cV]));
        }
        List<Map<String, Object>> out = new ArrayList<Map<String, Object>>();
        String oggi = oggi();
        for (String sem = dal; sem.compareTo(oggi) <= 0; sem = prossimoSemestre(sem)) {
            Map.Entry<String, Double> e = serie.floorEntry(sem);
            // la serie deve arrivare almeno al primo giorno del semestre, altrimenti il dato non è ancora definitivo
            if (e == null || serie.lastKey().compareTo(sem) < 0) continue;
            Map<String, Object> v = new LinkedHashMap<String, Object>();
            v.put("dal", sem); v.put("tasso", e.getValue());
            out.add(v);
        }
        return out;
    }

    /** Righe {mese, indice, base} dall'ISTAT a partire dal mese {@code dalMese} (aaaa-mm). */
    public List<Map<String, Object>> indiciFoi(String dalMese) throws IOException {
        List<String[]> righe = csv(scarica(urlIstat + dalMese, "application/vnd.sdmx.data+csv;version=1.0.0"));
        List<Map<String, Object>> out = new ArrayList<Map<String, Object>>();
        if (righe.isEmpty()) return out;
        int cT = indice(righe.get(0), "TIME_PERIOD"), cV = indice(righe.get(0), "OBS_VALUE");
        for (int k = 1; k < righe.size(); k++) {
            String[] r = righe.get(k);
            if (r.length <= Math.max(cT, cV) || r[cV].isEmpty() || !r[cT].matches("\\d{4}-\\d{2}")) continue;
            Map<String, Object> v = new LinkedHashMap<String, Object>();
            v.put("mese", r[cT]); v.put("indice", Double.valueOf(r[cV])); v.put("base", baseIstat);
            out.add(v);
        }
        return out;
    }

    /* ---------------- rete e CSV ---------------- */

    private String scarica(String indirizzo, String accept) throws IOException {
        HttpURLConnection c = Rete.prepara((HttpURLConnection) new URL(indirizzo).openConnection());
        c.setConnectTimeout(timeoutMs);
        c.setReadTimeout(timeoutMs);
        c.setRequestProperty("Accept", accept);
        c.setRequestProperty("User-Agent", "strumenti-forensi/1.0");
        int st = c.getResponseCode();
        if (st == 404) return "";
        if (st != 200) throw new IOException("Risposta " + st + " da " + new URL(indirizzo).getHost());
        try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.UTF_8))) {
            StringBuilder b = new StringBuilder(); char[] buf = new char[8192]; int n;
            while ((n = r.read(buf)) > 0) b.append(buf, 0, n);
            return b.toString();
        } finally { c.disconnect(); }
    }

    static List<String[]> csv(String testo) {
        List<String[]> out = new ArrayList<String[]>();
        List<String> campi = new ArrayList<String>();
        StringBuilder cur = new StringBuilder();
        boolean virgolette = false;
        for (int i = 0; i < testo.length(); i++) {
            char ch = testo.charAt(i);
            if (virgolette) {
                if (ch == '"') { if (i + 1 < testo.length() && testo.charAt(i + 1) == '"') { cur.append('"'); i++; } else virgolette = false; }
                else cur.append(ch);
            } else if (ch == '"') virgolette = true;
            else if (ch == ',') { campi.add(cur.toString()); cur.setLength(0); }
            else if (ch == '\n' || ch == '\r') {
                if (ch == '\r' && i + 1 < testo.length() && testo.charAt(i + 1) == '\n') i++;
                campi.add(cur.toString()); cur.setLength(0);
                if (!(campi.size() == 1 && campi.get(0).isEmpty())) out.add(campi.toArray(new String[0]));
                campi.clear();
            } else cur.append(ch);
        }
        if (cur.length() > 0 || !campi.isEmpty()) { campi.add(cur.toString()); out.add(campi.toArray(new String[0])); }
        return out;
    }

    private static int indice(String[] testata, String nome) throws IOException {
        for (int k = 0; k < testata.length; k++) if (nome.equals(testata[k].trim())) return k;
        throw new IOException("Formato inatteso: manca la colonna " + nome);
    }

    /* ---------------- date ---------------- */

    private static SimpleDateFormat fmt() { SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT); f.setTimeZone(TimeZone.getTimeZone("Europe/Rome")); f.setLenient(false); return f; }
    static String oggi() { return fmt().format(Calendar.getInstance(TimeZone.getTimeZone("Europe/Rome")).getTime()); }

    static String primoDelSemestre(String data) {
        int y = Integer.parseInt(data.substring(0, 4)), m = Integer.parseInt(data.substring(5, 7));
        return y + (m <= 6 ? "-01-01" : "-07-01");
    }

    static String prossimoSemestre(String sem) {
        int y = Integer.parseInt(sem.substring(0, 4)), m = Integer.parseInt(sem.substring(5, 7));
        return m < 7 ? y + "-07-01" : (y + 1) + "-01-01";
    }

    static String spostaGiorni(String data, int giorni) {
        try {
            SimpleDateFormat f = fmt(); Calendar c = Calendar.getInstance(TimeZone.getTimeZone("Europe/Rome"));
            c.setTime(f.parse(data)); c.add(Calendar.DAY_OF_MONTH, giorni); return f.format(c.getTime());
        } catch (java.text.ParseException e) { throw new IllegalArgumentException("Data non valida: " + data); }
    }

    static String mesePrecedente(String mese, int n) {
        int y = Integer.parseInt(mese.substring(0, 4)), m = Integer.parseInt(mese.substring(5, 7)) - n;
        while (m < 1) { m += 12; y--; }
        return y + "-" + (m < 10 ? "0" : "") + m;
    }
}
