package org.planb72.app;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        Lijsten.naUpdate(this);
        registerPlugin(PlanB72Plugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    WebView web = getBridge() == null ? null : getBridge().getWebView();
                    if (web != null && web.canGoBack()) web.goBack();
                    else moveTaskToBack(true);
                }
            }
        );
    }

    /** De eigen server moet er staan vóór de eerste pagina laadt. */
    @Override
    protected void load() {
        super.load();
        getBridge().setWebViewClient(new Server(getBridge()));
    }

    @Override
    public void onStart() {
        super.onStart();
        Downloads.van(this).hervat();
    }
}
