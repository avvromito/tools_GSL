package it.gsl.strumenti;

import java.io.InputStream;
import java.util.Calendar;
import java.util.TimeZone;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.logging.Level;
import java.util.logging.Logger;
import javax.servlet.ServletContext;
import javax.servlet.ServletContextEvent;
import javax.servlet.ServletContextListener;

/** Avvia l'archivio all'avvio dell'applicazione e programma l'aggiornamento automatico giornaliero. */
public class Avvio implements ServletContextListener {
    private static final Logger LOG = Logger.getLogger(Avvio.class.getName());
    static final String ARCHIVIO = Avvio.class.getName() + ".archivio";
    static final String AGGIORNATORE = Avvio.class.getName() + ".aggiornatore";
    static final String CONFIG = Avvio.class.getName() + ".config";
    static final String GIURISPRUDENZA = Avvio.class.getName() + ".giurisprudenza";
    static final String COMUNI = Avvio.class.getName() + ".comuni";
    private ScheduledExecutorService pianificatore;

    @Override
    public void contextInitialized(ServletContextEvent ev) {
        ServletContext ctx = ev.getServletContext();
        Configurazione cfg = new Configurazione(ctx);
        StatoFonti.inizia(cfg.cartellaDati);
        Norme.inizia(cfg.cartellaDati);
        try (InputStream iniziali = ctx.getResourceAsStream(cfg.datiIniziali)) {
            Archivio archivio = new Archivio(cfg.cartellaDati, iniziali);
            FontiUfficiali fonti = new FontiUfficiali(cfg.serieBce, cfg.flussoIstat, cfg.chiaveIstat, cfg.baseIstat, cfg.timeoutSecondi);
            final Aggiornatore agg = new Aggiornatore(archivio, fonti, "ISTAT, flusso " + cfg.flussoIstat);
            ctx.setAttribute(ARCHIVIO, archivio);
            ctx.setAttribute(AGGIORNATORE, agg);
            ctx.setAttribute(CONFIG, cfg);
            final Giurisprudenza giur = cfg.giurisprudenza ? new Giurisprudenza(cfg.cartellaDati, cfg.timeoutSecondi, cfg.giurisprudenzaRassegne) : null;
            if (giur != null) ctx.setAttribute(GIURISPRUDENZA, giur);
            final Comuni comuni = new Comuni(cfg.cartellaDati, risorsa(ctx, "/strumenti/codici-catastali.json"), risorsa(ctx, "/strumenti/cap-comuni.json"), cfg.timeoutSecondi);
            ctx.setAttribute(COMUNI, comuni);
            LOG.info("Strumenti forensi: archivio in " + cfg.cartellaDati);
            if (!cfg.gestoreConfigurato()) LOG.warning("Strumenti forensi: nessun gestore configurato (strumenti.gestore.*): le tabelle sono in sola lettura per tutti");
            if (cfg.aggiornamentoAutomatico) {
                pianificatore = Executors.newSingleThreadScheduledExecutor(r -> { Thread t = new Thread(r, "strumenti-forensi-aggiornamento"); t.setDaemon(true); return t; });
                pianificatore.schedule(agg::aggiornaTutto, 5, TimeUnit.MINUTES);
                pianificatore.scheduleAtFixedRate(agg::aggiornaTutto, minutiFinoAlle(cfg.oraAggiornamento), 24 * 60, TimeUnit.MINUTES);
                // indice degli articoli dei codici: ogni settimana (e all'avvio se manca o è vecchio)
                final java.nio.file.Path indice = cfg.cartellaDati.resolve("codici-indice.json");
                final int to = cfg.timeoutSecondi;
                Runnable rifai = () -> { try { IndiceCodici.aggiorna(indice, to); } catch (Exception e) { LOG.log(Level.WARNING, "Strumenti forensi: indice dei codici non aggiornato", e); } };
                pianificatore.scheduleAtFixedRate(rifai, IndiceCodici.daAggiornare(indice) ? 15 : minutiFinoAlle(cfg.oraAggiornamento) + 60, 7 * 24 * 60, TimeUnit.MINUTES);
                // giurisprudenza (Rassegna mensile della Cassazione e massime della Corte costituzionale): ogni settimana,
                // in un thread a parte perché la prima volta scarica molti file; se manca, parte 2 minuti dopo l'avvio
                // comuni ISTAT e norme delle tabelle manuali: ogni settimana (la prima volta pochi minuti dopo l'avvio)
                pianificatore.scheduleAtFixedRate(comuni::aggiorna, comuni.daAggiornare() ? 3 : minutiFinoAlle(cfg.oraAggiornamento) + 30, 7 * 24 * 60, TimeUnit.MINUTES);
                pianificatore.scheduleAtFixedRate(() -> Norme.verifica(Math.min(to, 30)), 4, 7 * 24 * 60, TimeUnit.MINUTES);
                if (giur != null) pianificatore.scheduleAtFixedRate(() -> giur.avvia(true), giur.daAggiornare() ? 2 : minutiFinoAlle(cfg.oraAggiornamento) + 120, 7 * 24 * 60, TimeUnit.MINUTES);
            }
        } catch (Exception e) {
            LOG.log(Level.SEVERE, "Strumenti forensi: avvio non riuscito: " + e.getMessage(), e);
        }
    }

    @Override
    public void contextDestroyed(ServletContextEvent ev) {
        if (pianificatore != null) pianificatore.shutdownNow();
    }

    private static byte[] risorsa(ServletContext ctx, String percorso) {
        try (InputStream in = ctx.getResourceAsStream(percorso)) {
            if (in == null) return null;
            java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream(); byte[] buf = new byte[65536]; int n;
            while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
            return b.toByteArray();
        } catch (java.io.IOException e) { return null; }
    }

    private static long minutiFinoAlle(int ora) {
        Calendar ora0 = Calendar.getInstance(TimeZone.getTimeZone("Europe/Rome"));
        Calendar c = (Calendar) ora0.clone();
        c.set(Calendar.HOUR_OF_DAY, ora); c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        if (!c.after(ora0)) c.add(Calendar.DAY_OF_MONTH, 1);
        return Math.max(1, (c.getTimeInMillis() - ora0.getTimeInMillis()) / 60000);
    }
}
