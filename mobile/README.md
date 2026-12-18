# WIRD mobile app

The WIRD app for Android and iOS. It is a Capacitor shell around the same web app
that runs at https://omarabdelaziz2.github.io/wird/, so the app and the site are
one product: the web app ships inside the app binary and runs offline.

- App id: `com.wird.app`
- App name: WIRD
- Android: minSdk 26 (Android 8), compile/target SDK 37
- iOS: deployment target set by the Capacitor template, iPhone and iPad

## Layout

```
index.html          the web app (repo root, owned by the web build)
mobile/
  android/          Android Studio project (committed, open it directly)
  ios/              Xcode project (committed, open it directly)
  assets/           icon and splash sources
  scripts/          prepare-web.mjs: copies the web app into www/
  capacitor.config.json
  package.json
```

`www/` and `node_modules/` are generated and not committed.

## The native layer

`native/wird-native.js` is copied into the web root and injected into the app's
`index.html` at build time by `scripts/prepare-web.mjs`. The web app at the repo
root is never modified, and the file never ships on the website.

What it adds, all of it feature-detected so a missing plugin leaves the app
working:

- a branded loading screen: the gold W on forest with a progress bar, shown
  before the first paint and faded out once the app has mounted
- reminders: a one-time invitation asks for notification permission, then the
  app schedules a nudge for every task that has both a date and a time, and
  re-syncs whenever the data changes or the app comes back to the foreground
- an app panel, opened by tapping the WIRD logo at the top: reminders on or off,
  export a full JSON copy of the data through the native share sheet, and the
  version
- haptics on taps, the Android back button (closes the panel, then walks the
  app's own history, then leaves the app), a forest status bar with light icons,
  and `adjustResize` so the keyboard pushes the layout instead of covering it

Permissions declared: `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `VIBRATE`,
and `SCHEDULE_EXACT_ALARM` (declared by the notifications plugin; reminders still
fire without it, only a few minutes less exactly).

Not wired yet, on purpose: the camera. It needs a web-side feature that attaches
a photo to a note or a task first; a permission with nothing behind it is the
thing to avoid.

## Build

The GitHub Actions workflow `.github/workflows/mobile.yml` runs on every push that
touches `index.html` or `mobile/`, and can be started by hand from the Actions tab.

It produces:

- `wird-android.apk`, signed and ready to install
- `wird-android.aab`, the Play Store upload
- `wird-ios-unsigned.zip`, proof the iOS project compiles

To publish a public download link, run the workflow by hand with **publish**
ticked. The APK and AAB land on the release page at
https://github.com/OmarAbdElAziz2/wird/releases

## Install on a phone

Open the `wird-android.apk` link on the Android phone, download it, tap it, and
allow installing from that source when Android asks. It installs like any app and
opens with its own icon, no browser bar.

Updates install over the old one and keep the data only while the signing key
stays the same. The key is not in this repository: it lives in the repository
secrets `ANDROID_KEYSTORE_B64` (the keystore, base64 encoded),
`ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`, and
the workflow decodes it at build time. Without those secrets the workflow still
runs, but the APK is unsigned and will not install.

## Build locally

```bash
cd mobile
npm install
npm run sync          # copy ../index.html into www/ and into both native projects
npm run open:android  # needs Android Studio
npm run open:ios      # needs a Mac with Xcode
```

For a local signed release APK, point Gradle at your own keystore:

```bash
cd mobile
npm run sync
cd android
./gradlew assembleRelease \
  -Pandroid.injected.signing.store.file=/path/to/your.jks \
  -Pandroid.injected.signing.store.password=<store password> \
  -Pandroid.injected.signing.key.alias=<alias> \
  -Pandroid.injected.signing.key.password=<key password>
```

## Icons and splash

`assets/` holds the 1024px icon, the Android adaptive foreground and background,
and the 2732px splash. After changing them:

```bash
cd mobile
npm run assets
```

That rewrites every Android density and the iOS asset catalog.

## Store submission

See `STORE.md` for exactly what is done and what still needs a Google Play or
Apple Developer account.
