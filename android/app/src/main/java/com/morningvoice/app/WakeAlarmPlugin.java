package com.morningvoice.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Bridge for the web app: Capacitor.Plugins.WakeAlarm */
@CapacitorPlugin(name = "WakeAlarm")
public class WakeAlarmPlugin extends Plugin {

    private JSObject state() {
        Context c = getContext();
        SharedPreferences p = WakeAlarm.prefs(c);
        JSObject o = new JSObject();
        o.put("supported", true);
        o.put("snooze", true);
        o.put("on", p.getBoolean("on", false));
        o.put("hour", p.getInt("hour", 7));
        o.put("minute", p.getInt("minute", 0));
        o.put("days", p.getInt("days", 127));
        o.put("next", WakeAlarm.nextTrigger(c));
        o.put("canExact", WakeAlarm.canExact(c));
        o.put("canFullScreen", WakeAlarm.canFullScreen(c));
        o.put("notifications", NotificationManagerCompat.from(c).areNotificationsEnabled());
        return o;
    }

    @PluginMethod
    public void status(PluginCall call) { call.resolve(state()); }

    @PluginMethod
    public void set(PluginCall call) {
        int h = call.getInt("hour", 7), m = call.getInt("minute", 0), d = call.getInt("days", 127);
        WakeAlarm.prefs(getContext()).edit().putBoolean("on", true).putInt("hour", h).putInt("minute", m)
            .putInt("days", d == 0 ? 127 : d).remove("snoozeAt").apply();
        WakeAlarm.schedule(getContext());
        call.resolve(state());
    }

    @PluginMethod
    public void off(PluginCall call) {
        WakeAlarm.prefs(getContext()).edit().putBoolean("on", false).remove("snoozeAt").apply();
        WakeAlarm.schedule(getContext());
        WakeAlarm.stopRing(getContext());
        call.resolve(state());
    }

    /** Rings once, after the given number of seconds, so people can hear and try it. */
    @PluginMethod
    public void test(PluginCall call) {
        int s = Math.max(5, call.getInt("seconds", 60));
        WakeAlarm.prefs(getContext()).edit().putLong("snoozeAt", System.currentTimeMillis() + s * 1000L).apply();
        boolean ok = WakeAlarm.schedule(getContext());
        JSObject o = state();
        o.put("ok", ok);
        call.resolve(o);
    }

    /** Silences the alarm and lets the lock screen come back over the app. */
    @PluginMethod
    public void stop(PluginCall call) {
        WakeAlarm.stopRing(getContext());
        if (getActivity() instanceof MainActivity) ((MainActivity) getActivity()).wakeDone(false);
        call.resolve();
    }

    @PluginMethod
    public void snooze(PluginCall call) {
        WakeAlarm.snooze(getContext(), WakeAlarm.SNOOZE_MIN);
        if (getActivity() instanceof MainActivity) ((MainActivity) getActivity()).wakeDone(true);
        call.resolve(state());
    }

    /** How the app was opened by the alarm ("ring", "up" or "show"), once. */
    @PluginMethod
    public void consumeLaunch(PluginCall call) {
        JSObject o = new JSObject();
        o.put("kind", WakeAlarm.pendingLaunch);
        WakeAlarm.pendingLaunch = null;
        call.resolve(o);
    }

    @PluginMethod
    public void openExactSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 31) open(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM));
        call.resolve();
    }

    @PluginMethod
    public void openFullScreenSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 34) open(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT));
        call.resolve();
    }

    private void open(Intent i) {
        i.setData(Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { getContext().startActivity(i); } catch (Exception e) {
            try { getContext().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) {}
        }
    }

    /** Called by MainActivity when the alarm opens the app while it is already running. */
    void wakeOpened(String kind) {
        JSObject o = new JSObject();
        o.put("kind", kind);
        notifyListeners("wake", o, true);
    }
}
