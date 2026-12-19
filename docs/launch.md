# Launch guide — Morning Voice

What's ready in this repo, what needs your accounts, and how to test before submitting.

## Ready
- iOS and Android projects (Capacitor), iPhone-only for 1.0, portrait, version 1.0.0
- App icon, splash screens (light/dark), Android notification icon
- Native reminders, haptics, keep-awake, saved progress, recordings as files, Android back button
- Apple privacy manifest (`ios/App/App/PrivacyInfo.xcprivacy`) and "no encryption" flag (skips the export question)
- Store rating prompt after the 5th finished routine (native only; the store decides whether it appears)
- 3-day free trial + paywall with real purchases through RevenueCat (test mode until the keys are filled in)
- Privacy policy and support pages: `privacy.html`, `support.html` (linked from Settings)
- Store text: `docs/store-listing.md`; screenshots: `store/`

## 1. Android upload key (do this once, keep it safe)
Google Play uses this key to recognise your uploads. With Play App Signing (the default) Google keeps the real
signing key, and a lost upload key can be reset through Play Console support — but keep a backup anyway.

On your computer (needs Java):

```
keytool -genkeypair -v -keystore morningvoice-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
base64 -i morningvoice-upload.jks | pbcopy      # macOS; on Linux: base64 -w0 morningvoice-upload.jks
```

In GitHub: repository → Settings → Secrets and variables → Actions → New repository secret:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | the base64 text you copied |
| `ANDROID_KEYSTORE_PASSWORD` | the keystore password you chose |
| `ANDROID_KEY_ALIAS` | `upload` |
| `ANDROID_KEY_PASSWORD` | the key password (often the same) |

Store the `.jks` file and passwords in a password manager. Never commit them.

Then: Actions → **Build apps** → **Run workflow**. The `android-release` job attaches **morning-voice-release-aab**,
the file you upload to Play Console. Each run gets a higher version code automatically.

## 2. Google Play
1. Create the app: name "Morning Voice", app (not game), free with in-app purchases.
2. Upload the `.aab` to **Internal testing** first, then **Closed testing** with at least 12 testers for 14 days
   (required for new personal accounts before production).
3. Fill in the store listing, data safety, content rating and target audience from `docs/store-listing.md`.
4. Create the in-app product `morningvoice.full` (USD 12.99).

## 3. Apple App Store
1. In App Store Connect create the app with bundle ID `com.morningvoice.app`, SKU `morningvoice`.
2. Build and upload from Xcode on a Mac (`npm run ios`, then Product → Archive), or with Codemagic.
3. Test through **TestFlight** on your own iPhone.
4. Fill in the listing, App Privacy (Purchase History only), age rating and review notes from `docs/store-listing.md`.
5. Create the non-consumable in-app purchase `morningvoice.full` (USD 12.99) and submit it together with the app.

## 4. Real purchases (needs both store accounts)
The code is done: `index.html` → `const RC={ios:'',android:'',entitlement:'full'}`. Until both keys are filled in
the app stays in test mode (and the web version always does).

**Store side first**
1. Apple: sign the **Paid Apps agreement** and fill in tax and banking (App Store Connect → Business). Purchases
   don't work, not even in the sandbox, until this is active.
2. Apple: create the **non-consumable** in-app purchase, product ID `morningvoice.full`, price USD 12.99,
   display name "Morning Voice Full", plus a review screenshot of the paywall (`store/` has one you can crop).
3. Google: set up a **payments profile**, then Monetize → Products → **One-time products** → create
   `morningvoice.full`, USD 12.99, and activate it. (Google only allows this after an `.aab` that contains
   the billing library has been uploaded, so upload to Internal testing first.)

**RevenueCat** (free up to USD 2.5k monthly revenue)
1. Sign up at app.revenuecat.com and create a project "Morning Voice".
2. **Add the App Store app**: bundle ID `com.morningvoice.app`; upload an **In-App Purchase key** (.p8) from
   App Store Connect → Users and Access → Integrations → In-App Purchase.
3. **Add the Play Store app**: package `com.morningvoice.app`; upload a **service account JSON** (RevenueCat's
   "Google Play service credentials" guide walks through it; Google can take up to 36 hours to accept it).
4. **Products**: import `morningvoice.full` from both stores.
5. **Entitlements**: create one called `full` and attach both products.
6. **API keys** (Project settings → API keys): copy the public **App Store key** (`appl_…`) and **Play Store key**
   (`goog_…`) into `RC` in `index.html`. These public keys are meant to ship inside the app; they aren't secrets.
   Then `npm run sync` and rebuild.

**Lower store fees (15% instead of 30%)**
- Apple: apply to the **App Store Small Business Program** (developer.apple.com/app-store/small-business-program).
- Google: the 15% rate applies to the first USD 1M a year once you set up your **account group** in Play Console
  (Settings → Developer account → Account groups).

**Test purchases**
- iPhone: App Store Connect → Users and Access → **Sandbox** → add a tester; on the phone sign in under
  Settings → Developer → Sandbox Apple Account. TestFlight builds also use the sandbox. Nothing is charged.
- Android: Play Console → Settings → **License testing** → add your Google account; install from the Internal
  testing link. Test cards are offered at checkout.

## 4b. Wake-up alarm
**Google Play** (Policy → App content): the app now uses two permissions Google reviews.
- **Exact alarms** (`SCHEDULE_EXACT_ALARM`): declare that the app has an alarm the user sets
  ("Wake-up alarm: the user picks a time and it rings like an alarm clock").
- **Full-screen intent** (`USE_FULL_SCREEN_INTENT`): declare "Alarm" as the use case. Google grants it for alarms;
  without it the alarm still rings, as a heads-up notification instead of over the lock screen.

**iPhone (AlarmKit, iOS 26+)**: `ios/App/App/WakeAlarmPlugin.swift` was written without a Mac. On the first Xcode
build, fix any AlarmKit name the compiler flags (the parts not confirmed from Apple's docs: `requestAuthorization()`,
`AlarmConfiguration.alarm(schedule:attributes:secondaryIntent:sound:)`, `cancel(id:)`, `.named("sunrise.caf")`).
Older iPhones show "Needs iOS 26 or later" and keep the normal morning reminder.

## 5. Test on real phones before submitting
Do each on one iPhone and one Android phone.

**Install and first run**
- [ ] Splash shows, then the sunrise opening; onboarding works
- [ ] Light and dark mode both look right (status bar text readable)

**Microphone**
- [ ] First humming step asks for the microphone; allow → the sun reacts to your hum
- [ ] Deny → the routine still works; allowing later in phone Settings makes it react
- [ ] Record your reading, play it back, find it in Progress after restarting the app

**Interruptions**
- [ ] Incoming call / alarm mid-session → come back, session can continue
- [ ] Lock the phone mid-session, unlock → no crash, timer sensible
- [ ] Screen doesn't sleep during a session
- [ ] iPhone silent switch on → nothing breaks (the app has no sounds; recordings still play)
- [ ] AirPods / Bluetooth headset: humming and recording still work

**Reminder**
- [ ] Settings → Remind me → allow notifications → arrives the next morning at the set time
- [ ] Change the time → the new time is used; Turn off → no more notifications
- [ ] Settings → Daytime moments → 3 a day: allow notifications; the first one arrives at the next slot
      (around 10:30, 13:30 or 16:30)
- [ ] Tap an exercise notification with the app closed → that exercise opens straight away; with the app open
      → same; tap a calm-voice tip → the app just opens
- [ ] Daytime moments → Off → no more daytime notifications

**Reminder offer and warm-up**
- [ ] After the very first routine the finish screen offers "Same time tomorrow?"; Remind me → notification
      permission → "Done. See you tomorrow at …"; it arrives the next morning
- [ ] Home → "Before a call": four short steps, the sun reacts to your voice, ends with "You're warmed up"

**Wake-up alarm**
- [ ] Settings → Wake-up alarm on → allow notifications (and on Android "Alarms & reminders") → "Rings tomorrow at …"
- [ ] Android: "Test: ring in 1 minute", lock the phone → the sunrise sound builds up, the wake screen shows over the
      lock screen; Snooze → rings again 9 minutes later; I'm up / Start routine → silence, then unlock
- [ ] Phone on silent / Do Not Disturb → the alarm still rings (Android: alarms allowed in DND; iPhone: AlarmKit)
- [ ] Restart the phone → the alarm still rings at the next time
- [ ] iPhone (iOS 26+): the system alarm shows "Good morning" with Stop and Start routine; Start routine opens the
      wake screen

**Interruptions and audio** (things only a real phone shows)
- [ ] Press the home button or lock the phone mid-routine → back in the app the session is paused; play
      continues it and the sun still reacts to your hum
- [ ] Receive a call during the humming step → same as above
- [ ] Record your reading, then play it back: it should come from the loudspeaker, not quietly from the
      earpiece (iPhones sometimes keep the earpiece route after using the microphone)
- [ ] Recording with AirPods connected, then playback

**Data**
- [ ] Force-quit and reopen: streak, progress, own texts and recordings are all still there
- [ ] Airplane mode: everything works

**Purchase (sandbox / license-test accounts)**
- [ ] Free trial shows days left in Settings
- [ ] After the 3-day trial: paywall on Start, on the before-call warm-up and on mini exercises from notifications; nothing else is locked
- [ ] The price shows in your local currency on the paywall
- [ ] Cancel the store sheet → nothing happens, no error
- [ ] Buy → "Thank you", everything unlocked
- [ ] Delete and reinstall → it unlocks by itself on launch (or after Restore purchase)
- [ ] Restore with an account that never bought → "No purchase found"
- [ ] Airplane mode → Buy shows "Store unavailable", nothing breaks

**Android only**
- [ ] Back button: closes sheets, asks before ending a session, otherwise goes to Today, then leaves the app
- [ ] Notification icon shows as a small white sun

## 6. Submit
- Apple: submit for review with the notes from `docs/store-listing.md` (usually 1–3 days).
- Google: after the 14-day closed test, apply for production and use a staged rollout (e.g. 20% → 100%).
