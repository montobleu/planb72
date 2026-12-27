package org.planb72.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.activity.result.ActivityResult;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** De brug naar schil/schil.ts. De camera vraagt de WebView zelf, na de uitleg van de schil. */
@CapacitorPlugin(
    name = "PlanB72",
    permissions = {
        @Permission(alias = "netwerk", strings = PlanB72Plugin.LOKAAL_NETWERK),
        @Permission(alias = "locatie", strings = { Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION })
    }
)
public class PlanB72Plugin extends Plugin {

    /** Vanaf Android 17 nodig om toestellen op hetzelfde netwerk te bereiken (de pagina Nabij). */
    static final String LOKAAL_NETWERK = "android.permission.ACCESS_LOCAL_NETWORK";

    private Downloads downloads;

    @Override
    public void load() {
        downloads = Downloads.van(getContext());
        downloads.luister((pad, soort, binnen, code, detail) -> {
            JSObject d = new JSObject().put("pad", pad).put("soort", soort).put("binnen", binnen);
            if (code != null) d.put("code", code);
            if (detail != null) d.put("detail", detail);
            notifyListeners("download", d);
        });
    }

    // ---------- Opslag en downloads ----------

    @PluginMethod
    public void lijst(PluginCall call) {
        JSObject uit = new JSObject();
        for (Map.Entry<String, long[]> e : downloads.lijst().entrySet()) {
            uit.put(e.getKey(), new JSObject().put("bytes", e.getValue()[0]).put("binnen", e.getValue()[1]));
        }
        call.resolve(new JSObject().put("bestanden", uit));
    }

    @PluginMethod
    public void haal(PluginCall call) {
        List<Downloads.Bestand> uit = new ArrayList<>();
        JSONArray l = call.getArray("bestanden", new JSArray());
        for (int i = 0; i < l.length(); i++) {
            JSONObject o = l.optJSONObject(i);
            if (o != null) uit.add(new Downloads.Bestand(o.optString("pad"), o.optLong("bytes"), o.isNull("sha256") ? null : o.optString("sha256")));
        }
        downloads.haal(uit);
        call.resolve();
    }

    @PluginMethod
    public void pauzeer(PluginCall call) {
        try {
            JSArray l = call.getArray("paden", null);
            downloads.pauzeer(l == null ? null : l.toList());
            call.resolve();
        } catch (JSONException e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void lopend(PluginCall call) {
        call.resolve(new JSObject().put("paden", new JSArray(downloads.lopend())));
    }

    @PluginMethod
    public void weg(PluginCall call) {
        String pad = call.getString("pad");
        if (!Opslag.geldig(pad)) {
            call.reject("ongeldig pad");
            return;
        }
        try {
            downloads.weg(pad);
            call.resolve();
        } catch (IOException e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void ruimte(PluginCall call) {
        Net n = new Net(getContext());
        call.resolve(new JSObject().put("vrij", Opslag.van(getContext()).vrij()).put("mobiel", n.mobiel()).put("spaarstand", n.spaarstand()));
    }

    @PluginMethod
    public void vernieuw(PluginCall call) {
        new Thread(() -> {
            Lijsten.vernieuw(getContext());
            call.resolve();
        }).start();
    }

    // ---------- Toestemming ----------

    /** Vraagt het systeem straks nog iets? Na twee keer weigeren niet meer: dan is uitleg zinloos. */
    @PluginMethod
    public void moetVragen(PluginCall call) {
        String wat = call.getString("wat", "");
        String recht;
        if (wat.equals("camera")) recht = Manifest.permission.CAMERA;
        else if (wat.equals("netwerk")) recht = LOKAAL_NETWERK;
        else recht = Manifest.permission.ACCESS_COARSE_LOCATION;
        boolean vragen = !(wat.equals("netwerk") && Build.VERSION.SDK_INT < 37) &&
            ContextCompat.checkSelfPermission(getContext(), recht) != PackageManager.PERMISSION_GRANTED;
        SharedPreferences p = getContext().getSharedPreferences("toestemming", Context.MODE_PRIVATE);
        if (vragen) {
            if (p.getBoolean(wat, false) && !ActivityCompat.shouldShowRequestPermissionRationale(getActivity(), recht)) vragen = false;
            p.edit().putBoolean(wat, true).apply();
        }
        call.resolve(new JSObject().put("vragen", vragen));
    }

    @PluginMethod
    public void netwerk(PluginCall call) {
        if (Build.VERSION.SDK_INT < 37 || getPermissionState("netwerk") == PermissionState.GRANTED) call.resolve();
        else requestPermissionForAlias("netwerk", call, "naNetwerk");
    }

    @PermissionCallback
    private void naNetwerk(PluginCall call) {
        call.resolve();
    }

    // ---------- Locatie ----------

    @PluginMethod
    public void positie(PluginCall call) {
        if (Plaatsbepaling.mag(getContext(), Manifest.permission.ACCESS_COARSE_LOCATION)) naLocatie(call);
        else requestPermissionForAlias("locatie", call, "naLocatie");
    }

    @PermissionCallback
    private void naLocatie(PluginCall call) {
        if (!Plaatsbepaling.mag(getContext(), Manifest.permission.ACCESS_COARSE_LOCATION)) {
            call.reject("Geen toestemming", String.valueOf(Plaatsbepaling.GEWEIGERD));
            return;
        }
        boolean nauwkeurig = Boolean.TRUE.equals(call.getBoolean("nauwkeurig", false));
        long leeftijd = call.getData().optLong("maxLeeftijd"), wachttijd = call.getData().optLong("wachttijd", 60_000);
        getActivity().runOnUiThread(() ->
            new Plaatsbepaling(getContext(), nauwkeurig, leeftijd, wachttijd, (l, fout) -> {
                if (l == null) {
                    call.reject("Geen positie", String.valueOf(fout));
                    return;
                }
                Object niets = JSONObject.NULL;
                call.resolve(
                    new JSObject()
                        .put("lat", l.getLatitude())
                        .put("lon", l.getLongitude())
                        .put("nauwkeurig", l.getAccuracy())
                        .put("hoogte", l.hasAltitude() ? l.getAltitude() : niets)
                        .put("hoogteNauwkeurig", l.hasVerticalAccuracy() ? l.getVerticalAccuracyMeters() : niets)
                        .put("richting", l.hasBearing() ? l.getBearing() : niets)
                        .put("snelheid", l.hasSpeed() ? l.getSpeed() : niets)
                        .put("tijd", l.getTime())
                );
            })
        );
    }

    // ---------- Delen, bewaren, afdrukken, scherm aan ----------

    @PluginMethod
    public void deel(PluginCall call) {
        ArrayList<Uri> uris = new ArrayList<>();
        String mime = "text/plain";
        try {
            JSONArray l = call.getArray("bestanden", new JSArray());
            File map = new File(getContext().getCacheDir(), "delen");
            map.mkdirs();
            File[] oud = map.listFiles();
            if (oud != null) for (File f : oud) f.delete();
            for (int i = 0; i < l.length(); i++) {
                JSONObject o = l.getJSONObject(i);
                File f = new File(map, o.getString("naam").replace('/', '-'));
                Files.write(f.toPath(), Base64.decode(o.getString("base64"), Base64.DEFAULT));
                uris.add(FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f));
                mime = o.optString("mime", "application/octet-stream");
            }
        } catch (JSONException | IOException | IllegalArgumentException e) {
            call.reject(e.getMessage());
            return;
        }
        List<String> delen = new ArrayList<>();
        for (String s : new String[] { call.getString("tekst"), call.getString("url") }) if (s != null && !s.isEmpty()) delen.add(s);
        String tekst = String.join("\n", delen);
        if (uris.isEmpty() && tekst.isEmpty()) {
            call.reject("Niets om te delen");
            return;
        }
        Intent i = new Intent(uris.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND).setType(uris.size() > 1 ? "*/*" : mime);
        if (uris.size() > 1) i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
        else if (uris.size() == 1) i.putExtra(Intent.EXTRA_STREAM, uris.get(0));
        if (!tekst.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, tekst);
        if (call.getString("titel") != null) i.putExtra(Intent.EXTRA_SUBJECT, call.getString("titel"));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        // Android zegt niet of er echt gedeeld werd.
        getActivity().startActivity(Intent.createChooser(i, call.getString("titel")));
        call.resolve(new JSObject().put("gedeeld", true));
    }

    /** Een bestand bewaren op een plaats die iemand zelf kiest. */
    @PluginMethod
    public void bewaar(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("mime", "application/octet-stream"))
            .putExtra(Intent.EXTRA_TITLE, call.getString("naam", "planb72"));
        try {
            startActivityForResult(call, i, "naBewaren");
        } catch (ActivityNotFoundException e) {
            call.reject(e.getMessage());
        }
    }

    @ActivityCallback
    private void naBewaren(PluginCall call, ActivityResult r) {
        if (call == null) return;
        Uri u = r.getResultCode() == Activity.RESULT_OK && r.getData() != null ? r.getData().getData() : null;
        if (u == null) {
            call.resolve(new JSObject().put("bewaard", false));
            return;
        }
        try (OutputStream uit = getContext().getContentResolver().openOutputStream(u, "wt")) {
            uit.write(Base64.decode(call.getString("base64", ""), Base64.DEFAULT));
            call.resolve(new JSObject().put("bewaard", true));
        } catch (IOException | RuntimeException e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void drukaf(PluginCall call) {
        String naam = call.getString("naam", "PlanB72");
        getActivity().runOnUiThread(() -> {
            PrintManager p = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
            if (p == null) {
                call.reject("Afdrukken kan niet op dit toestel");
                return;
            }
            // De opmaak voor papier van de pagina zelf (@media print).
            PrintAttributes blad = new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build();
            p.print(naam, new OpWit(getBridge().getWebView(), naam), blad);
            call.resolve();
        });
    }

    /** De marges van het blad krijgen de achtergrond van de WebView; die is donker. Wit zolang er afgedrukt wordt. */
    private static final class OpWit extends PrintDocumentAdapter {

        private final WebView web;
        private final PrintDocumentAdapter echt;

        OpWit(WebView web, String naam) {
            this.web = web;
            echt = web.createPrintDocumentAdapter(naam);
        }

        @Override
        public void onStart() {
            web.setBackgroundColor(Color.WHITE);
            echt.onStart();
        }

        @Override
        public void onLayout(PrintAttributes oud, PrintAttributes nieuw, CancellationSignal stop, LayoutResultCallback klaar, Bundle extra) {
            echt.onLayout(oud, nieuw, stop, klaar, extra);
        }

        @Override
        public void onWrite(PageRange[] bladen, ParcelFileDescriptor doel, CancellationSignal stop, WriteResultCallback klaar) {
            echt.onWrite(bladen, doel, stop, klaar);
        }

        @Override
        public void onFinish() {
            echt.onFinish();
            web.setBackgroundColor(ContextCompat.getColor(web.getContext(), R.color.achtergrond));
        }
    }

    @PluginMethod
    public void wakker(PluginCall call) {
        boolean aan = Boolean.TRUE.equals(call.getBoolean("aan", false));
        getActivity().runOnUiThread(() -> {
            if (aan) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }
}
