# Launch guide — Morning Voice

What's ready in this repo, what needs your accounts, and how to test before submitting.

## Ready
- iOS and Android projects (Capacitor), iPhone-only for 1.0, portrait, version 1.0.0
- App icon, splash screens (light/dark), Android notification icon
- Native reminders, haptics, keep-awake, saved progress, recordings as files, Android back button
- Apple privacy manifest (`ios/App/App/PrivacyInfo.xcprivacy`) and "no encryption" flag (skips the export question)
- Store rating prompt after the 5th finished routine (native only; the store decides whether it appears)
- Free week + paywall, purchase in **test mode** until RevenueCat is connected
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
4. Fill in the listing, App Privacy ("Data Not Collected"), age rating and review notes from `docs/store-listing.md`.
5. Create the non-consumable in-app purchase `morningvoice.full` (USD 12.99) and submit it together with the app.

## 4. Real purchases (needs both store accounts)
Create a free RevenueCat project, connect both stores, add the `morningvoice.full` product to an entitlement called
`full`, and share the public SDK keys. The app's `STORE` object (in `index.html`) is the only place that changes.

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

**Data**
- [ ] Force-quit and reopen: streak, progress, own texts and recordings are all still there
- [ ] Airplane mode: everything works

**Purchase (once RevenueCat is connected, with sandbox / test accounts)**
- [ ] Free week shows days left in Settings
- [ ] After the free week: paywall on Start, locks on Standard/Deep/Real life/Yours/record
- [ ] Buy → unlocked; delete and reinstall → Restore purchase → unlocked again

**Android only**
- [ ] Back button: closes sheets, asks before ending a session, otherwise goes to Today, then leaves the app
- [ ] Notification icon shows as a small white sun

## 6. Submit
- Apple: submit for review with the notes from `docs/store-listing.md` (usually 1–3 days).
- Google: after the 14-day closed test, apply for production and use a staged rollout (e.g. 20% → 100%).
