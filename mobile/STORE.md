# Store submission state

## Ready now

| Thing | State |
| --- | --- |
| App id / bundle id | `com.wird.app` on both platforms |
| App name | WIRD |
| Icons | 1024 source, every Android density including adaptive, iOS 1024 |
| Splash | Android densities and iOS asset catalog, forest background |
| Version | `versionName 1.0.0`, `versionCode 1`, iOS `MARKETING_VERSION 1.0` |
| Android release build | signed APK and AAB on every push |
| iOS build | compiles for device without signing on every push |
| iOS export config | `ios/ExportOptions.plist`, app-store-connect method |
| Encryption declaration | `ITSAppUsesNonExemptEncryption = false` in `Info.plist` |

## Needs Omar's Google Play account

1. Create the app in Play Console with package name `com.wird.app`.
2. Enrol in Play App Signing (default) and register an upload key. The key in
   The build key is not in the repository; it is held in the repository secrets.
   Generate a dedicated upload key for Play and keep it there.
3. Upload `wird-android.aab` from a release to the internal testing track.
4. Fill the listing: name WIRD, short and full description, 512x512 icon, 1024x500
   feature graphic, at least 2 phone screenshots, category, contact email.
5. Data safety form: the app stores everything locally on the device and sends
   nothing to a server. No account data leaves the phone.
6. Content rating questionnaire, target audience, then roll out.

## Needs Omar's Apple Developer account

1. Enrol at developer.apple.com ($99/year), then create the app record in App Store
   Connect with bundle id `com.wird.app`.
2. In Xcode, sign in with the account, pick the team for the App target, and let
   automatic signing create the provisioning profile.
3. Archive and upload: `xcodebuild -project ios/App/App.xcodeproj -scheme App
   -configuration Release -archivePath build/App.xcarchive archive`, then
   `-exportArchive` with `ios/ExportOptions.plist`.
   The same commands can run in the iOS job once the signing certificate and
   profile are added as repository secrets.
4. App Store Connect: category Productivity, privacy answers "data not collected"
   (everything stays on the device), screenshots for 6.7" and 6.1", then submit.

## Before either store

- The web app must be final. The app embeds whatever `index.html` is on `main`.
- The APK is signed with the key held in the repository secrets. Generate a
  dedicated upload key for Play and keep it out of the repository.
- Add a privacy policy URL if the listing needs one; with no server and no
  analytics, the statement is short.
- Fonts are loaded from Google Fonts over the network today. Bundling them would
  make the very first paint fully offline. Not required to ship.

## Preview builds (decision of Dec 18)

Preview APKs share one disposable signing key. It is the actual signing identity
of anything installed from a preview build: every preview updates in place
because of it, and it is replaced once at store time. It is kept out of the
repository, the vault and any message, and it is retired when the permanent
upload key arrives.

The permanent signing identity is a Play Store decision and comes later: when
the app is finished, generate a fresh upload key under the Play account, put it
in the repository secrets, and sign CI builds with it. At that point the preview
comes off the phone once, because a different key cannot update it in place.
