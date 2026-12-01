package it.gsl.strumenti;

import java.nio.file.Path;
import java.nio.file.Paths;
import javax.servlet.ServletContext;

/** Impostazioni lette dai context-param di web.xml (tutte facoltative). */
final class Configurazione {
    final Path cartellaDati;
    final String datiIniziali, attributoUtente, serieBce, flussoIstat, chiaveIstat, baseIstat, ruoloGestore, attributoGestore;
    final java.util.Set<String> valoriGestore, utentiGestori;
    final boolean richiediUtente, aggiornamentoAutomatico;
    final int oraAggiornamento, timeoutSecondi, openapiLimite, giurisprudenzaRassegne;
    final boolean giurisprudenza;
    final Path openapiFileToken;

    Configurazione(ServletContext ctx) {
        String base = System.getProperty("catalina.base", System.getProperty("user.home"));
        cartellaDati = Paths.get(p(ctx, "strumenti.cartellaDati", Paths.get(base, "dati", "strumenti-forensi").toString()));
        datiIniziali = p(ctx, "strumenti.datiIniziali", "/strumenti/dati-iniziali.json");
        attributoUtente = p(ctx, "strumenti.attributoUtente", "");
        richiediUtente = Boolean.parseBoolean(p(ctx, "strumenti.richiediUtente", "true"));
        aggiornamentoAutomatico = Boolean.parseBoolean(p(ctx, "strumenti.aggiornamentoAutomatico", "true"));
        oraAggiornamento = Integer.parseInt(p(ctx, "strumenti.oraAggiornamento", "6"));
        timeoutSecondi = Integer.parseInt(p(ctx, "strumenti.timeoutSecondi", "60"));
        serieBce = p(ctx, "strumenti.bce.serie", "D.U2.EUR.4F.KR.MRR_FR.LEV");
        flussoIstat = p(ctx, "strumenti.istat.flusso", "169_748_DF_DCSP_FOI1B2025_1");
        chiaveIstat = p(ctx, "strumenti.istat.chiave", "M.IT.101.4.00ST");
        baseIstat = p(ctx, "strumenti.istat.base", "2025");
        ruoloGestore = p(ctx, "strumenti.gestore.ruolo", "");
        attributoGestore = p(ctx, "strumenti.gestore.attributo", "");
        valoriGestore = elenco(p(ctx, "strumenti.gestore.valore", ""));
        utentiGestori = elenco(p(ctx, "strumenti.gestore.utenti", ""));
        openapiFileToken = Paths.get(p(ctx, "strumenti.openapi.fileToken", cartellaDati.resolve("openapi-token.txt").toString()));
        openapiLimite = Integer.parseInt(p(ctx, "strumenti.openapi.limiteMensile", "1000"));
        giurisprudenza = Boolean.parseBoolean(p(ctx, "strumenti.giurisprudenza", "true"));
        giurisprudenzaRassegne = Integer.parseInt(p(ctx, "strumenti.giurisprudenza.rassegne", "24"));
    }

    boolean gestoreConfigurato() { return !ruoloGestore.isEmpty() || !attributoGestore.isEmpty() || !utentiGestori.isEmpty(); }

    private static java.util.Set<String> elenco(String v) {
        java.util.Set<String> s = new java.util.HashSet<String>();
        for (String x : v.split(",")) if (!x.trim().isEmpty()) s.add(x.trim().toLowerCase());
        return s;
    }

    private static String p(ServletContext ctx, String nome, String predefinito) {
        String v = ctx.getInitParameter(nome);
        return v == null || v.trim().isEmpty() ? predefinito : v.trim();
    }
}
