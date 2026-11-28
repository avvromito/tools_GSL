package it.gsl.strumenti;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Lettura e scrittura JSON minimale (oggetti → LinkedHashMap, array → ArrayList, numeri → Double). Nessuna libreria esterna. */
public final class Json {
    private final String s;
    private int i;

    private Json(String s) { this.s = s; }

    public static Object leggi(String testo) {
        Json p = new Json(testo);
        p.spazi();
        Object v = p.valore();
        p.spazi();
        if (p.i != p.s.length()) throw p.errore("testo in eccesso");
        return v;
    }

    @SuppressWarnings("unchecked")
    public static Map<String, Object> oggetto(String testo) {
        Object o = leggi(testo);
        if (!(o instanceof Map)) throw new IllegalArgumentException("Atteso un oggetto JSON");
        return (Map<String, Object>) o;
    }

    private IllegalArgumentException errore(String msg) { return new IllegalArgumentException("JSON non valido (" + msg + ") alla posizione " + i); }

    private void spazi() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }

    private Object valore() {
        if (i >= s.length()) throw errore("fine inattesa");
        char c = s.charAt(i);
        switch (c) {
            case '{': return ogg();
            case '[': return arr();
            case '"': return str();
            case 't': parola("true"); return Boolean.TRUE;
            case 'f': parola("false"); return Boolean.FALSE;
            case 'n': parola("null"); return null;
            default: return numero();
        }
    }

    private void parola(String w) { if (!s.startsWith(w, i)) throw errore("atteso " + w); i += w.length(); }

    private Map<String, Object> ogg() {
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        i++; spazi();
        if (i < s.length() && s.charAt(i) == '}') { i++; return m; }
        while (true) {
            spazi();
            if (i >= s.length() || s.charAt(i) != '"') throw errore("attesa una chiave");
            String k = str();
            spazi();
            if (i >= s.length() || s.charAt(i) != ':') throw errore("attesi due punti");
            i++; spazi();
            m.put(k, valore());
            spazi();
            if (i >= s.length()) throw errore("oggetto non chiuso");
            char c = s.charAt(i++);
            if (c == '}') return m;
            if (c != ',') throw errore("attesa una virgola");
        }
    }

    private List<Object> arr() {
        List<Object> l = new ArrayList<Object>();
        i++; spazi();
        if (i < s.length() && s.charAt(i) == ']') { i++; return l; }
        while (true) {
            spazi();
            l.add(valore());
            spazi();
            if (i >= s.length()) throw errore("array non chiuso");
            char c = s.charAt(i++);
            if (c == ']') return l;
            if (c != ',') throw errore("attesa una virgola");
        }
    }

    private String str() {
        StringBuilder b = new StringBuilder();
        i++;
        while (i < s.length()) {
            char c = s.charAt(i++);
            if (c == '"') return b.toString();
            if (c == '\\') {
                if (i >= s.length()) break;
                char e = s.charAt(i++);
                switch (e) {
                    case 'n': b.append('\n'); break;
                    case 't': b.append('\t'); break;
                    case 'r': b.append('\r'); break;
                    case 'b': b.append('\b'); break;
                    case 'f': b.append('\f'); break;
                    case 'u':
                        if (i + 4 > s.length()) throw errore("sequenza \\u incompleta");
                        b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; break;
                    default: b.append(e);
                }
            } else b.append(c);
        }
        throw errore("stringa non chiusa");
    }

    private Double numero() {
        int a = i;
        while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
        if (a == i) throw errore("carattere inatteso");
        try { return Double.valueOf(s.substring(a, i)); } catch (NumberFormatException e) { throw errore("numero non valido"); }
    }

    /* ---------- scrittura ---------- */
    public static String scrivi(Object o) { StringBuilder b = new StringBuilder(); scrivi(b, o); return b.toString(); }

    @SuppressWarnings("unchecked")
    private static void scrivi(StringBuilder b, Object o) {
        if (o == null) b.append("null");
        else if (o instanceof String) stringa(b, (String) o);
        else if (o instanceof Boolean) b.append(o.toString());
        else if (o instanceof Number) numero(b, (Number) o);
        else if (o instanceof Map) {
            b.append('{'); boolean p = true;
            for (Map.Entry<String, Object> e : ((Map<String, Object>) o).entrySet()) {
                if (!p) b.append(','); p = false;
                stringa(b, e.getKey()); b.append(':'); scrivi(b, e.getValue());
            }
            b.append('}');
        } else if (o instanceof List) {
            b.append('['); boolean p = true;
            for (Object x : (List<Object>) o) { if (!p) b.append(','); p = false; scrivi(b, x); }
            b.append(']');
        } else stringa(b, o.toString());
    }

    private static void numero(StringBuilder b, Number n) {
        double d = n.doubleValue();
        if (Double.isNaN(d) || Double.isInfinite(d)) { b.append("null"); return; }
        if (d == Math.rint(d) && Math.abs(d) < 1e15) b.append((long) d);
        else b.append(BigDecimal.valueOf(d).stripTrailingZeros().toPlainString());
    }

    private static void stringa(StringBuilder b, String s) {
        b.append('"');
        for (int k = 0; k < s.length(); k++) {
            char c = s.charAt(k);
            switch (c) {
                case '"': b.append("\\\""); break;
                case '\\': b.append("\\\\"); break;
                case '\n': b.append("\\n"); break;
                case '\r': b.append("\\r"); break;
                case '\t': b.append("\\t"); break;
                default:
                    if (c < 0x20 || c == ' ' || c == ' ') b.append(String.format("\\u%04x", (int) c));
                    else b.append(c);
            }
        }
        b.append('"');
    }
}
