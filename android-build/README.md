# Android release package

This folder contains the Bazaar listing copy and the generated Android release files. The Android
wrapper source and its Gradle project are kept under `app/android/`, on the dedicated
`android-build` Git branch, so the default `main` branch remains unchanged.

## Build

From this folder, run `./build-android.ps1`. It builds the React app, syncs it into the Capacitor
Android project, creates a release APK and AAB, generates the Bazaar BIN companion for the AAB,
and copies all three files here.

To generate only the Bazaar companion for an existing AAB, run
`./generate-bazaar-bin.ps1`. Bazaar requires the AAB and its matching BIN for Bundle publishing;
the BIN must be generated with the same release key as the AAB.

The release build needs a signing key. The first release key is kept locally in this folder and
excluded from Git. The script reads `signing.properties` automatically. To use another key, supply
these environment variables before running the script:

```powershell
$env:VAJEHA_KEYSTORE_PATH = 'C:\path\to\vajeha-release.jks'
$env:VAJEHA_KEYSTORE_PASSWORD = '<keystore password>'
$env:VAJEHA_KEY_ALIAS = 'vajeha-release'
$env:VAJEHA_KEY_PASSWORD = '<key password>'
```

The keystore and `signing.properties` are deliberately excluded from Git. Keep a secure backup of
both the keystore and its passwords: future Bazaar updates must be signed with the same key.
`android-build/` holds distributable APK/AAB files, not credentials.

## Package identity

- Display name: `واژه‌ها`
- Android application ID: `com.vajeha.app`
- Current update: `1.0.1` (`versionCode` 2; follows the published `1.0.0`)
- Minimum Android version: Android 7 / API 24 (Capacitor 8 baseline)

## Release outputs

- `vajeha-1.0.1.apk` — install directly on an Android device.
- `vajeha-1.0.1.aab` — upload as an Android App Bundle where supported by the store.
- `vajeha-1.0.1.bin` — upload together with the matching AAB in Bazaar.
- `vajeha-icon-512.png` — 512×512 app icon for the Bazaar listing.
- `vajeha-icon-maskable-512.png` — maskable icon variant for stores or launchers that support it.

## Store assets still needed

The listing text is in `bazaar-listing-fa.md`. Before submitting, add current screenshots from the
finished Android app and the publisher's support email and privacy-policy URL in the Bazaar console.
