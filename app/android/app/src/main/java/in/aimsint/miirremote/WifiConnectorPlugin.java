package in.aimsint.miirremote;

import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.wifi.WifiNetworkSpecifier;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "WifiConnector")
public class WifiConnectorPlugin extends Plugin {

    private ConnectivityManager.NetworkCallback activeCallback;

    private synchronized void releaseCallback(ConnectivityManager cm) {
        if (activeCallback != null && cm != null) {
            try {
                cm.unregisterNetworkCallback(activeCallback);
            } catch (Exception ignored) {
            }
            activeCallback = null;
        }
    }

    @PluginMethod
    public void connectToEsp(PluginCall call) {
        String ssid = call.getString("ssid", "IR Blaster");
        String password = call.getString("password", "88888888");

        if (ssid == null || ssid.trim().isEmpty()) {
            call.reject("WiFi SSID cannot be empty");
            return;
        }

        ConnectivityManager cm = (ConnectivityManager) getContext()
                .getApplicationContext()
                .getSystemService(Context.CONNECTIVITY_SERVICE);

        if (cm == null) {
            call.reject("Connectivity service unavailable");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            releaseCallback(cm);
            try {
                cm.bindProcessToNetwork(null);
            } catch (Exception ignored) {
            }

            WifiNetworkSpecifier.Builder specifierBuilder = new WifiNetworkSpecifier.Builder()
                    .setSsid(ssid.trim());
            if (password != null && !password.isEmpty()) {
                specifierBuilder.setWpa2Passphrase(password);
            }

            NetworkRequest request = new NetworkRequest.Builder()
                    .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
                    .removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                    .setNetworkSpecifier(specifierBuilder.build())
                    .build();

            final AtomicBoolean settled = new AtomicBoolean(false);
            ConnectivityManager.NetworkCallback callback = new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(Network network) {
                    try {
                        cm.bindProcessToNetwork(network);
                    } catch (Exception ignored) {
                    }
                    if (settled.compareAndSet(false, true)) {
                        JSObject ret = new JSObject();
                        ret.put("connected", true);
                        ret.put("ssid", ssid.trim());
                        call.resolve(ret);
                    }
                }

                @Override
                public void onUnavailable() {
                    releaseCallback(cm);
                    if (settled.compareAndSet(false, true)) {
                        JSObject ret = new JSObject();
                        ret.put("connected", false);
                        ret.put("cancelled", true);
                        call.resolve(ret);
                    }
                }

                @Override
                public void onLost(Network network) {
                    try {
                        cm.bindProcessToNetwork(null);
                    } catch (Exception ignored) {
                    }
                }
            };

            synchronized (this) {
                activeCallback = callback;
            }

            try {
                cm.requestNetwork(request, callback, 25000);
            } catch (Exception e) {
                releaseCallback(cm);
                if (settled.compareAndSet(false, true)) {
                    call.reject("Could not request WiFi network: " + e.getMessage());
                }
            }
        } else {
            openWifiPanelIntent();
            JSObject ret = new JSObject();
            ret.put("connected", false);
            ret.put("openedSettings", true);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void openWifiSettings(PluginCall call) {
        openWifiPanelIntent();
        JSObject ret = new JSObject();
        ret.put("opened", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void disconnectEspWifi(PluginCall call) {
        ConnectivityManager cm = (ConnectivityManager) getContext()
                .getApplicationContext()
                .getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm != null) {
            releaseCallback(cm);
            try {
                cm.bindProcessToNetwork(null);
            } catch (Exception ignored) {
            }
        }
        JSObject ret = new JSObject();
        ret.put("disconnected", true);
        call.resolve(ret);
    }

    private void openWifiPanelIntent() {
        Intent intent;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            intent = new Intent(Settings.Panel.ACTION_WIFI);
        } else {
            intent = new Intent(Settings.ACTION_WIFI_SETTINGS);
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getActivity().startActivity(intent);
    }
}
