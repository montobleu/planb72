package org.planb72.app;

import android.content.Context;
import android.os.storage.StorageManager;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;
import org.json.JSONObject;

/**
 * De opslag van de app: no_backup/planb72, dus nooit in de reservekopie (alles is opnieuw te downloaden).
 *
 * - data/: volledige, nagekeken bestanden, met dezelfde paden als onder /data/ op de website;
 * - bezig/: per onafgewerkte download de stand (.json) en wat al binnen is (.deel);
 * - lijsten/: de nieuwste catalogus, kaarten.json en routes.json (de versie in de app zelf is de terugval).
 */
final class Opslag {

    /** Alleen gewone namen, hoogstens vier mappen diep; elk deel begint met een letter of cijfer, dus nooit '..'. */
    private static final Pattern GELDIG = Pattern.compile("[A-Za-z0-9][A-Za-z0-9._-]*(/[A-Za-z0-9][A-Za-z0-9._-]*){0,3}");

    final File data;
    final File bezig;
    final File lijsten;
    private final Context context;
    private static Opslag ik;

    private Opslag(Context c) {
        context = c;
        File wortel = new File(c.getNoBackupFilesDir(), "planb72");
        data = new File(wortel, "data");
        bezig = new File(wortel, "bezig");
        lijsten = new File(wortel, "lijsten");
        for (File m : new File[] { data, bezig, lijsten }) m.mkdirs();
    }

    static synchronized Opslag van(Context c) {
        if (ik == null) ik = new Opslag(c.getApplicationContext());
        return ik;
    }

    static boolean geldig(String pad) {
        return pad != null && GELDIG.matcher(pad).matches();
    }

    File bestand(String pad) {
        return new File(data, pad);
    }

    /** Volledige bestanden met hun grootte. */
    Map<String, Long> volledig() {
        Map<String, Long> uit = new HashMap<>();
        loop(data, "", uit);
        return uit;
    }

    private static void loop(File map, String voor, Map<String, Long> uit) {
        File[] inhoud = map.listFiles();
        if (inhoud == null) return;
        for (File f : inhoud) {
            if (f.isDirectory()) loop(f, voor + f.getName() + "/", uit);
            else uit.put(voor + f.getName(), f.length());
        }
    }

    /** Controlesom in stukken: ook een bestand van gigabytes past zo in het geheugen. */
    static String sha256(File f) throws IOException {
        try (InputStream in = new FileInputStream(f)) {
            MessageDigest som = MessageDigest.getInstance("SHA-256");
            byte[] b = new byte[1 << 20];
            for (int n; (n = in.read(b)) > 0; ) som.update(b, 0, n);
            StringBuilder s = new StringBuilder();
            for (byte x : som.digest()) s.append(String.format("%02x", x));
            return s.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
    }

    /** Vrije ruimte, met wat het systeem voor deze app nog kan vrijmaken. */
    long vrij() {
        try {
            StorageManager s = context.getSystemService(StorageManager.class);
            return s.getAllocatableBytes(s.getUuidForPath(data));
        } catch (IOException | RuntimeException e) {
            return data.getUsableSpace();
        }
    }

    static byte[] lees(InputStream in) throws IOException {
        ByteArrayOutputStream uit = new ByteArrayOutputStream();
        byte[] b = new byte[1 << 16];
        for (int n; (n = in.read(b)) > 0; ) uit.write(b, 0, n);
        return uit.toByteArray();
    }

    static JSONObject leesJson(File f) {
        try (InputStream in = new FileInputStream(f)) {
            return new JSONObject(new String(lees(in), StandardCharsets.UTF_8));
        } catch (Exception e) {
            return null;
        }
    }

    /** Eerst helemaal schrijven, dan pas vervangen. */
    static void schrijf(File doel, byte[] inhoud) throws IOException {
        File tijdelijk = new File(doel.getPath() + ".nieuw");
        try (FileOutputStream uit = new FileOutputStream(tijdelijk)) {
            uit.write(inhoud);
            uit.getFD().sync();
        }
        if (!tijdelijk.renameTo(doel)) throw new IOException("hernoemen mislukt: " + doel.getName());
    }
}
