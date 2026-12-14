package com.morningvoice.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Receives the alarm itself and the Snooze button (only from this app). */
public class WakeAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (WakeAlarm.ACTION_FIRE.equals(a)) {
            long now = System.currentTimeMillis();
            if (WakeAlarm.prefs(c).getLong("snoozeAt", 0) <= now + 60_000L) WakeAlarm.prefs(c).edit().remove("snoozeAt").apply();
            WakeAlarm.ring(c);
            WakeAlarm.schedule(c);
        } else if (WakeAlarm.ACTION_SNOOZE.equals(a)) {
            WakeAlarm.snooze(c, WakeAlarm.SNOOZE_MIN);
        }
    }
}
