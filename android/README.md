# سگ باهوش و محاسبه بقا — Smart Dog & Survival Math

# Smart Dog & Survival Math Android release

This Android shell wraps the existing Smart Dog & Survival Math HTML5 game hosted by the Cloudflare Worker. It does not duplicate or rewrite gameplay.

## Current release configuration

- Application ID: `com.siko.smart-dog-survival-math`
- Display name: `سگ گله‌بان`
- Version: `1.0.0 (versionCode 1)`
- Minimum Android: API 23
- Target Android: API 35
- Game URL: `https://smart-dog-survival-math-api.dvzvb6emu37s.workers.dev/`
- Billing and advertising: intentionally not integrated in this first release.

## Build locally

Install Android Studio with Android SDK Platform 35 and JDK 17. From the repository root:

```bash
gradle -p android assembleDebug
```

Debug APK:

`android/app/build/outputs/apk/debug/app-debug.apk`

For a Play/Myket-style release build:

```bash
gradle -p android assembleRelease
```

A release APK is only signed when the four signing environment variables below are supplied. Keep the keystore private and back it up securely.

- `smart-dog-survival-math_KEYSTORE_PATH`
- `smart-dog-survival-math_KEYSTORE_PASSWORD`
- `smart-dog-survival-math_KEY_ALIAS`
- `smart-dog-survival-math_KEY_PASSWORD`

Do not commit a keystore, passwords, or signing properties to Git.

## First-release scope

- Full-screen Android WebView
- JavaScript and DOM storage enabled for the existing game
- HTTPS-only game origin; mixed content and local file access disabled
- Retry screen when the game server cannot be reached
- No payment or ad SDKs yet; future integrations belong in the native Android layer.

## Important operational note

The game is currently served remotely. Players need an internet connection, and the Worker must remain deployed and available. This wrapper does not make the game playable offline.
