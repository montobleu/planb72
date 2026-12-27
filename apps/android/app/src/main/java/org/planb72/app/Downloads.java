package org.planb72.app;

import android.content.Context;
import android.system.ErrnoException;
import android.system.OsConstants;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Haalt grote bestanden op, rechtstreeks naar de schijf. Na een onderbreking (geen verbinding, app afgesloten, toestel
 * herstart) gaat een download verder waar ze was, met Range en If-Range: is het bestand op de server intussen
 * vervangen, dan begint ze opnieuw. Een bestand komt pas in Opslag.data als grootte en controlesom kloppen.
 *
 * Zolang er iets loopt, houdt Achtergrond de app in leven.
 */
final class Downloads {

    interface Luisteraar {
        void op(String pad, String soort, long binnen, String code, String detail);
    }

    static final class Bestand {

        final String pad;
        final long bytes;
        final String sha256;

        Bestand(String pad, long bytes, String sha256) {
            this.pad = pad;
            this.bytes = bytes;
            this.sha256 = sha256 == null || sha256.isEmpty() ? null : sha256;
        }

        boolean gelijk(Bestand b) {
            return bytes == b.bytes && (sha256 == null ? b.sha256 == null : sha256.equals(b.sha256));
        }
    }

    private static final class Taak {

        final Bestand b;
        volatile boolean stop;
        volatile long binnen;
        volatile HttpURLConnection verbinding;
        String etag;
        boolean weg;
        Bestand opnieuw;
        long gemeld;

        Taak(Bestand b) {
            this.b = b;
        }
    }

    private static final class Mislukt extends Exception {

        final String code;

        Mislukt(String code, String detail) {
            super(detail);
            this.code = code;
        }
    }

    /** Zoveel keer na elkaar mislukt mét verbinding: dan ligt het niet aan het netwerk van dit toestel. */
    private static final int POGINGEN = 8;

    private static Downloads ik;
    private final Context context;
    private final Opslag opslag;
    private final Net net;
    private final ExecutorService werkers = Executors.newFixedThreadPool(2);
    // Bewaakt `taken` en de tellers; ook om te wachten op verbinding.
    private final Object slot = new Object();
    private final Map<String, Taak> taken = new LinkedHashMap<>();
    private long rondeTotaal;
    private long rondeKlaar;
    private volatile Luisteraar luisteraar;

    private Downloads(Context c) {
        context = c;
        opslag = Opslag.van(c);
        net = new Net(c);
        net.bijVerbinding(() -> {
            synchronized (slot) {
                slot.notifyAll();
            }
        });
    }

    static synchronized Downloads van(Context c) {
        if (ik == null) ik = new Downloads(c.getApplicationContext());
        return ik;
    }

    void luister(Luisteraar l) {
        luisteraar = l;
    }

    // ---------- Opdrachten ----------

    void haal(List<Bestand> bestanden) {
        for (Bestand b : bestanden) zet(b);
        synchronized (slot) {
            if (!taken.isEmpty()) Achtergrond.begin(context);
        }
    }

    /** Bij het openen van de app: verder met wat niet gepauzeerd was. */
    void hervat() {
        List<Bestand> uit = new ArrayList<>();
        for (JSONObject s : standen()) if (s.optBoolean("wil")) uit.add(bestandUit(s));
        if (!uit.isEmpty()) haal(uit);
    }

    void pauzeer(List<String> paden) {
        synchronized (slot) {
            for (Taak t : new ArrayList<>(taken.values())) if (paden == null || paden.contains(t.b.pad)) stop(t);
        }
    }

    List<String> lopend() {
        synchronized (slot) {
            List<String> uit = new ArrayList<>();
            for (Taak t : taken.values()) if (!t.stop) uit.add(t.b.pad);
            return uit;
        }
    }

    /** Per pad: grootte en wat binnen is. Gelijk betekent volledig en nagekeken. */
    Map<String, long[]> lijst() {
        Map<String, long[]> uit = new HashMap<>();
        for (JSONObject s : standen()) {
            Bestand b = bestandUit(s);
            uit.put(b.pad, new long[] { b.bytes, Math.min(deel(b.pad).length(), b.bytes - 1) });
        }
        for (Map.Entry<String, Long> e : opslag.volledig().entrySet()) uit.put(e.getKey(), new long[] { e.getValue(), e.getValue() });
        return uit;
    }

    void weg(String pad) throws IOException {
        synchronized (slot) {
            Taak t = taken.get(pad);
            if (t != null) {
                t.weg = true;
                t.opnieuw = null;
                stop(t);
            } else wisBezig(pad);
            File f = opslag.bestand(pad);
            if (f.exists() && !f.delete()) throw new IOException("verwijderen mislukt: " + pad);
        }
    }

    /** Voor de melding in de statusbalk: { binnen, totaal }. */
    long[] voortgang() {
        synchronized (slot) {
            long n = rondeKlaar;
            for (Taak t : taken.values()) n += t.binnen;
            return new long[] { n, rondeTotaal };
        }
    }

    boolean leeg() {
        synchronized (slot) {
            return taken.isEmpty();
        }
    }

    // ---------- Eén bestand ----------

    private void zet(Bestand b) {
        if (!Opslag.geldig(b.pad) || b.bytes <= 0) {
            meld(b.pad, "fout", 0, "opslag", "ongeldig pad");
            return;
        }
        synchronized (slot) {
            if (opslag.bestand(b.pad).length() == b.bytes) {
                meld(b.pad, "klaar", b.bytes, null, null);
                return;
            }
            Taak loopt = taken.get(b.pad);
            if (loopt != null) {
                if (loopt.stop) loopt.opnieuw = b;
                else meld(b.pad, "voortgang", loopt.binnen, null, null);
                return;
            }
            Taak t = new Taak(b);
            JSONObject oud = Opslag.leesJson(stand(b.pad));
            if (oud != null && bestandUit(oud).gelijk(b)) t.etag = oud.optString("etag", null);
            else deel(b.pad).delete();
            t.binnen = deel(b.pad).length();
            schrijfStand(t, true);
            if (taken.isEmpty()) rondeTotaal = rondeKlaar = 0;
            rondeTotaal += b.bytes;
            taken.put(b.pad, t);
            werkers.execute(() -> werk(t));
        }
        meld(b.pad, "voortgang", deel(b.pad).length(), null, null);
    }

    private void stop(Taak t) {
        t.stop = true;
        HttpURLConnection v = t.verbinding;
        // Niet op deze draad: het netwerk mag de pagina niet ophouden.
        if (v != null) new Thread(v::disconnect).start();
        slot.notifyAll();
    }

    private void werk(Taak t) {
        Mislukt fout = null;
        boolean klaar = false;
        try {
            klaar = haalOp(t);
        } catch (Mislukt e) {
            fout = e;
        } catch (RuntimeException e) {
            fout = new Mislukt("opslag", String.valueOf(e));
        }
        Bestand opnieuw;
        synchronized (slot) {
            taken.remove(t.b.pad);
            opnieuw = t.opnieuw;
            if (t.weg) {
                wisBezig(t.b.pad);
                opslag.bestand(t.b.pad).delete();
            } else if (klaar || (fout != null && !fout.code.equals("verbinding") && !fout.code.equals("vol"))) wisBezig(t.b.pad);
            else schrijfStand(t, false);
            if (klaar) rondeKlaar += t.b.bytes;
            else rondeTotaal -= t.b.bytes;
        }
        if (klaar) meld(t.b.pad, "klaar", t.b.bytes, null, null);
        else if (fout != null) meld(t.b.pad, "fout", t.binnen, fout.code, fout.getMessage());
        else meld(t.b.pad, "gestopt", t.binnen, null, null);
        if (opnieuw != null) haal(List.of(opnieuw));
        else if (leeg()) Achtergrond.klaar(context);
    }

    /** Waar als het bestand er volledig staat, onwaar als iemand het stopte. */
    private boolean haalOp(Taak t) throws Mislukt {
        File deel = deel(t.b.pad);
        int mis = 0;
        while (!t.stop) {
            long voor = deel.length();
            try {
                if (voor < t.b.bytes) stuk(t, deel, voor);
                if (t.stop) return false;
                if (deel.length() == t.b.bytes) {
                    kijkNa(t, deel);
                    return !t.stop;
                }
            } catch (IOException e) {
                if (t.stop) return false;
                if (vol(e)) throw new Mislukt("vol", e.getMessage());
                if (deel.length() > voor) mis = 0;
                if (net.verbonden() && ++mis >= POGINGEN) throw new Mislukt("verbinding", String.valueOf(e.getMessage()));
            }
            synchronized (slot) {
                try {
                    // Zonder netwerk tot het er weer is; anders telkens wat langer.
                    if (!t.stop) slot.wait(net.verbonden() ? Math.min(30_000, 500L << mis) : 60_000);
                } catch (InterruptedException e) {
                    return false;
                }
            }
        }
        return false;
    }

    private void stuk(Taak t, File deel, long van) throws IOException, Mislukt {
        HttpURLConnection v = Instellingen.van(context).verbind(t.b.pad, 30_000);
        t.verbinding = v;
        try {
            if (van > 0 && t.etag != null) {
                v.setRequestProperty("Range", "bytes=" + van + "-");
                v.setRequestProperty("If-Range", t.etag);
            } else van = 0;
            int status = v.getResponseCode();
            if (status == 404 || status == 410) throw new Mislukt("weg", t.b.pad + ": " + status);
            if (status == 408 || status == 429 || status >= 500) throw new IOException("server: " + status);
            if (status == 206) {
                String bereik = v.getHeaderField("Content-Range");
                if (bereik == null || !bereik.startsWith("bytes " + van + "-")) throw new Mislukt("server", "verkeerd bereik: " + bereik);
            } else if (status == 200) {
                van = 0;
            } else throw new Mislukt("server", t.b.pad + ": " + status);
            long lengte = v.getContentLengthLong();
            if (lengte >= 0 && van + lengte != t.b.bytes) throw new Mislukt("som", t.b.pad + ": " + (van + lengte) + " in plaats van " + t.b.bytes + " bytes");
            // Een zwakke ETag ("W/…") waarborgt niet dat de bytes dezelfde zijn.
            String etag = v.getHeaderField("ETag");
            t.etag = etag != null && etag.startsWith("\"") ? etag : null;
            schrijfStand(t, true);

            try (InputStream in = v.getInputStream(); RandomAccessFile uit = new RandomAccessFile(deel, "rw")) {
                uit.setLength(van);
                uit.seek(van);
                t.binnen = van;
                byte[] b = new byte[1 << 18];
                for (int n; !t.stop && (n = in.read(b)) > 0; ) {
                    if (t.binnen + n > t.b.bytes) throw new Mislukt("som", t.b.pad + ": meer dan " + t.b.bytes + " bytes");
                    uit.write(b, 0, n);
                    t.binnen += n;
                    long nu = System.currentTimeMillis();
                    if (nu - t.gemeld > 300) {
                        t.gemeld = nu;
                        meld(t.b.pad, "voortgang", t.binnen, null, null);
                    }
                }
                uit.getFD().sync();
            }
        } finally {
            t.verbinding = null;
            v.disconnect();
        }
    }

    private void kijkNa(Taak t, File deel) throws IOException, Mislukt {
        if (t.b.sha256 != null && !Opslag.sha256(deel).equals(t.b.sha256)) throw new Mislukt("som", t.b.pad);
        synchronized (slot) {
            if (t.stop) return;
            File doel = opslag.bestand(t.b.pad);
            doel.getParentFile().mkdirs();
            if (!deel.renameTo(doel)) throw new Mislukt("opslag", "hernoemen mislukt: " + t.b.pad);
        }
    }

    // ---------- Hulp ----------

    private void meld(String pad, String soort, long binnen, String code, String detail) {
        Luisteraar l = luisteraar;
        if (l != null) l.op(pad, soort, binnen, code, detail);
    }

    private static boolean vol(Throwable e) {
        for (; e != null; e = e.getCause()) if (e instanceof ErrnoException && ((ErrnoException) e).errno == OsConstants.ENOSPC) return true;
        return false;
    }

    private File stand(String pad) {
        return new File(opslag.bezig, pad.replace('/', '~') + ".json");
    }

    private File deel(String pad) {
        return new File(opslag.bezig, pad.replace('/', '~') + ".deel");
    }

    private void wisBezig(String pad) {
        stand(pad).delete();
        deel(pad).delete();
    }

    private List<JSONObject> standen() {
        List<JSONObject> uit = new ArrayList<>();
        File[] alle = opslag.bezig.listFiles((m, naam) -> naam.endsWith(".json"));
        if (alle != null) for (File f : alle) {
            JSONObject s = Opslag.leesJson(f);
            if (s != null && Opslag.geldig(s.optString("pad")) && s.optLong("bytes") > 0) uit.add(s);
        }
        return uit;
    }

    private static Bestand bestandUit(JSONObject s) {
        return new Bestand(s.optString("pad"), s.optLong("bytes"), s.optString("sha256", null));
    }

    private void schrijfStand(Taak t, boolean wil) {
        try {
            JSONObject s = new JSONObject().put("pad", t.b.pad).put("bytes", t.b.bytes).put("sha256", t.b.sha256).put("etag", t.etag).put("wil", wil);
            Opslag.schrijf(stand(t.b.pad), s.toString().getBytes(StandardCharsets.UTF_8));
        } catch (JSONException | IOException e) {
            // Dan begint deze download na een onderbreking opnieuw.
        }
    }
}
