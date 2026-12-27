package org.planb72.app;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;

/** Is er een netwerk, en is het duur? */
final class Net {

    private final ConnectivityManager cm;

    Net(Context c) {
        cm = c.getSystemService(ConnectivityManager.class);
    }

    private boolean heeft(int transport) {
        Network n = cm.getActiveNetwork();
        NetworkCapabilities k = n == null ? null : cm.getNetworkCapabilities(n);
        return k != null && (transport < 0 ? k.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) : k.hasTransport(transport));
    }

    boolean verbonden() {
        return heeft(-1);
    }

    boolean mobiel() {
        return heeft(NetworkCapabilities.TRANSPORT_CELLULAR);
    }

    boolean spaarstand() {
        return cm.isActiveNetworkMetered() && cm.getRestrictBackgroundStatus() == ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED;
    }

    void bijVerbinding(Runnable doe) {
        cm.registerDefaultNetworkCallback(
            new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(Network n) {
                    doe.run();
                }
            }
        );
    }
}
