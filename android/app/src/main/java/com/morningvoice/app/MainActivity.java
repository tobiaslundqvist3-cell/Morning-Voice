package com.morningvoice.app;

import android.app.KeyguardManager;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WakeAlarmPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        handleWake(getIntent(), false);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleWake(intent, true);
    }

    /** Opened from the wake-up alarm: show over the lock screen and tell the web app. */
    private void handleWake(Intent i, boolean running) {
        if (i == null) return;
        String kind = i.getStringExtra(WakeAlarm.EXTRA);
        if (kind == null) return;
        i.removeExtra(WakeAlarm.EXTRA);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
        if ("up".equals(kind)) WakeAlarm.stopRing(this);
        WakeAlarm.pendingLaunch = kind;
        if (running && bridge != null) {
            PluginHandle h = bridge.getPlugin("WakeAlarm");
            if (h != null && h.getInstance() instanceof WakeAlarmPlugin) ((WakeAlarmPlugin) h.getInstance()).wakeOpened(kind);
        }
    }

    /** The alarm was answered: stop showing over the lock screen. After a snooze the app steps aside. */
    void wakeDone(boolean snoozed) {
        runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= 27) {
                setShowWhenLocked(false);
                setTurnScreenOn(false);
            }
            KeyguardManager km = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
            if (snoozed) moveTaskToBack(true);
            else if (km != null && km.isKeyguardLocked() && Build.VERSION.SDK_INT >= 26) km.requestDismissKeyguard(this, null);
        });
    }
}
