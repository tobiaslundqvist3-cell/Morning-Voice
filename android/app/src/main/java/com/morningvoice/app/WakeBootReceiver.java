package com.morningvoice.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Alarms are cleared by a restart, a clock or time-zone change, an app update or a permission change: set it again. */
public class WakeBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) { WakeAlarm.schedule(c); }
}
