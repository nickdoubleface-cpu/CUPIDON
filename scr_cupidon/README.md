<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/46fdf0bd-5106-4073-8e39-a668d9bc3812

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Android APK

The Android wrapper uses Capacitor. Install the Android SDK and a JDK supported by
the generated Gradle project, then register `com.cupidon.mobile` as an Android app
in Firebase. Enable Google sign-in, add the debug and release SHA fingerprints to
Firebase, and place the downloaded `google-services.json` at `android/app/`.
The Android build script checks this Firebase registration and Google OAuth
client before bundling. Do not commit that file or a signing keystore.

Set `VITE_API_BASE_URL` in `.env.local` to the public HTTPS address of the deployed
backend. Set `CORS_ORIGINS` on the backend to the production web-app origin; the
Capacitor localhost origins are already allowed. Keep `GEMINI_API_KEY` on the
backend only. The Android app uses native Firebase Google sign-in and bridges its
credential into the web Firebase session.

Subscription checkout and merchant-video rewards are intentionally disabled
until real payment/ad providers can verify transactions server-side. User rules
allow spending credits, but do not allow clients to add credits or upgrade plans.

### Deploying the backend

Build the container from `scr_cupidon/` and deploy it to a Node-compatible host
such as Cloud Run. Inject `GEMINI_API_KEY` from the host's secret manager; set
`FIREBASE_PROJECT_ID`, `FIRESTORE_DATABASE_ID`, `CORS_ORIGINS`, and `PORT` as
server environment variables. Do not copy `.env.local` into the image. After
deployment, use the backend's public HTTPS origin as `VITE_API_BASE_URL`, register
the Android package and signing fingerprints in Firebase, and run
`npm run build:android`.

Deploy Firestore rules only after reviewing them and signing in to the correct
Firebase account with deploy permission:

```sh
npx firebase-tools deploy --only firestore:rules --project astute-champion-m2w8r
```

Build and synchronize the Android web assets with:

```sh
npm run build:android
```

Then create a debug APK with `cd android && ./gradlew assembleDebug`. For a signed
release, set `CUPIDON_KEYSTORE_PATH`, `CUPIDON_KEYSTORE_PASSWORD`,
`CUPIDON_KEY_ALIAS`, and `CUPIDON_KEY_PASSWORD` in the build environment, then run
`./gradlew assembleRelease` from `android/`. A Play Store release also needs Play
App Signing fingerprints, production Firestore rules, a privacy policy, and store
listing assets.
