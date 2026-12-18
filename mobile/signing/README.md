# Sideload signing key

`wird-sideload.jks.b64` is a 2048-bit RSA key, base64 encoded, used to sign the
APK that gets installed on phones by hand.

- Keystore password: `wird-sideload`
- Key alias: `wird`
- Key password: `wird-sideload`

Every build uses this key, so a new APK installs over the old one and keeps the
app's data. If the key changes, Android refuses the update and the app has to be
uninstalled first, which erases the local data.

The key is in the repo because the repo is public and the build runs there. That
is fine for sideloading and it is **not** suitable as a store key:

- For Google Play, Play App Signing holds the real app signing key. This key can
  serve as the upload key, and a fresh one should be generated for that.
- For the App Store, Apple manages signing through Omar's developer account.

Replace the key before any public distribution:

```bash
keytool -genkeypair -v -keystore wird.jks -alias wird -keyalg RSA -keysize 2048 \
  -validity 10950 -storepass <password> -keypass <password> \
  -dname "CN=WIRD, O=WIRD, L=Cairo, C=EG"
base64 -w0 wird.jks > wird-sideload.jks.b64
```

Then update the passwords in `.github/workflows/mobile.yml`.
