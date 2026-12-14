# Morning Voice

A calm, guided 10-minute morning voice routine: breathing, humming, pitch slides, yawn-sighs, slow speaking and a closing breath.

Open `index.html` in a browser, or enable GitHub Pages (Settings → Pages → Deploy from a branch → `main` / root).
On an HTTPS page the built-in recorder works; your browser asks for microphone permission the first time.
Progress, check-ins and recordings are stored in your browser only.

## Native apps (iOS and Android)

The same `index.html` is packaged as a native app with [Capacitor](https://capacitorjs.com). Inside the app it uses native
features instead of web ones: daily reminder notifications, haptics, keep-screen-awake, the status bar, the Android back
button, and progress and recordings saved in app storage so the phone can't clear them.

```
npm install          # needs Node 24+
npm run sync         # copies the web app into www/ and updates ios/ and android/
npm run ios          # opens Xcode (Mac only)
npm run android      # opens Android Studio
```

Every push to `main` builds both apps on GitHub Actions (`.github/workflows/build-apps.yml`); the Android run attaches an
installable debug APK. App ID: `com.morningvoice.app` (change it in `capacitor.config.json`, `android/app/build.gradle`
and the Xcode project before the first store upload, if you want a different one).

App icon, splash screens and the Android notification icon are drawn by `scripts/make-assets.cjs` (sources in `assets/`);
regenerate every native size with `npx capacitor-assets generate --ios --android` after changing them.
