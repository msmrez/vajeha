# Vajeha for Android

A Trusted Web Activity (TWA): a thin Android app that opens https://vajeha.com full-screen in the
phone's Chrome. Same code, storage, microphone and offline mode as the website, and a web deploy
(`npm run deploy` in `app/`) updates the Android app too. Generated with Bubblewrap 1.27 from the live
web manifest; `twa-manifest.json` holds the settings it was generated from.

Package name: `com.vajeha.app` (permanent).

## Build

Never on the web server. GitHub builds it: Actions → **Android build** → Run workflow. The
secrets it needs are listed at the top of `.github/workflows/android.yml`. Download the run's artifact:

| File | Where it goes |
|------|---------------|
| `vajeha-play.aab` | Google Play Console → Release → upload |
| `bazaar/vajeha.aab` + `bazaar/*.bin` | Cafe Bazaar developer panel → new version → upload both (the .bin only matches that exact .aab) |
| `vajeha-bazaar.apk` | Only for installing by hand on a test phone |
| `assetlinks.json` | `app/public/.well-known/assetlinks.json`, then `npm run deploy` |

Each upload needs a higher `versionCode` than the last one in that store (workflow input).

## assetlinks.json

Without it on vajeha.com, the app shows a browser address bar. It must list the SHA-256 of
every key that signs an installed copy:
- your upload key (Bazaar APK, and Play if you skip Play App Signing);
- Play's app-signing key (Play Console → Test and release → App integrity), once Play re-signs the app.
  Set it as the `PLAY_SIGNING_SHA256` repo variable and rerun, or add it to the file by hand.

Check: https://developers.google.com/digital-asset-links/tools/generator

## Keep safe

The upload keystore and its password. Losing it means no more updates on Bazaar.

## If the first build fails

"SDK platform 36 / build-tools missing": add `- uses: android-actions/setup-android@v3` before the
build step in the workflow.
