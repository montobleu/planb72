package org.planb72.app;

import android.content.Context;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * De lijsten met downloads. Kaarten worden vaker vernieuwd dan de app zelf; een oude lijst zou naar bestanden wijzen
 * die niet meer bestaan. Ze worden alleen ververst als iemand de downloads opent, en vervangen pas als ze goed zijn.
 */
final class Lijsten {

    static final List<String> NAMEN = List.of("catalogus.json", "kaarten.json", "routes.json");

    private Lijsten() {}

    /** Na een update van de app kan de meegeleverde lijst nieuwer zijn dan de bewaarde. */
    static void naUpdate(Context c) {
        Opslag o = Opslag.van(c);
        File f = new File(o.lijsten, "versie.json");
        JSONObject oud = Opslag.leesJson(f);
        long nu = 0;
        try {
            nu = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).lastUpdateTime;
        } catch (android.content.pm.PackageManager.NameNotFoundException e) {
            // Kan niet: het is deze app zelf.
        }
        if (oud != null && oud.optLong("versie") == nu) return;
        for (String n : NAMEN) new File(o.lijsten, n).delete();
        try {
            Opslag.schrijf(f, new JSONObject().put("versie", nu).toString().getBytes(StandardCharsets.UTF_8));
        } catch (IOException | JSONException e) {
            // Volgende keer opnieuw.
        }
    }

    /** Niet op de hoofddraad. */
    static void vernieuw(Context c) {
        if (!new Net(c).verbonden()) return;
        NAMEN.parallelStream().forEach((n) -> {
            try {
                HttpURLConnection v = Instellingen.van(c).verbind(n, 6000);
                try (InputStream in = v.getInputStream()) {
                    if (v.getResponseCode() != 200) return;
                    byte[] d = Opslag.lees(in);
                    JSONObject j = new JSONObject(new String(d, StandardCharsets.UTF_8));
                    if (j.optJSONArray("blokken") != null || j.optJSONArray("pakketten") != null) Opslag.schrijf(new File(Opslag.van(c).lijsten, n), d);
                } finally {
                    v.disconnect();
                }
            } catch (IOException | JSONException e) {
                // De lijst die er al is, blijft.
            }
        });
    }
}
