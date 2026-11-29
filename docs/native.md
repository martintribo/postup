# PostUp native shell

Capacitor 7 wraps the SvelteKit app for Android and iOS. The app id is `now.postup.app`.

Two modes, selected by `CAP_MODE` when you build or sync:

| Mode | What the webview loads | When |
| --- | --- | --- |
| `remote` (default) | `https://postup.now`, with `app-shell/offline.html` if that host is down | What ships today |
| `bundled` | The static SPA in `build-app/` | Target (D7). API calls go to `https://postup.now` |

`CAP_SERVER_URL` overrides the remote origin. `VITE_API_ORIGIN` overrides the bundled API origin (default `https://postup.now`).

## Bundled SPA

```bash
pnpm install
pnpm run build:app
```

`build:app` sets `CAP_MODE=bundled` and writes `build-app/`. The fallback page is `build-app/index.html`. The default `pnpm run build` stays on `adapter-auto` and is still the website build.

The script fills two build-time holes if they are unset. It does not query a database.

- `PUBLIC_MAPBOX_ACCESS_TOKEN` may be empty. The places search routes import it, and the SvelteKit build refuses a missing static public env var. Set the real token when you want those server routes to call Mapbox.
- `DATABASE_URL` may be a dummy (`postgres://127.0.0.1:1/postup_build`). `src/lib/server/db` throws at import if it is unset. The bundled build does not run queries.

Sync the shell into the native projects with the same mode, or the app will still be pointing at `app-shell/`:

```bash
CAP_MODE=bundled pnpm exec cap sync
```

## Screens that still need server loads

The shell boots. It does not render real screens yet. Every page depends on `src/routes/+layout.server.ts` (session user, unread count, oauth providers). Those loads run on the SvelteKit server. The static shell has no server, and this branch does not rewrite the pages. Foundation moves each load onto `/api`.

Page server loads. A star means the page also has form actions, which the shell cannot run:

- `/` `src/routes/+page.server.ts` *
- `/activity`
- `/admin/reports` *
- `/inbox`
- `/login` *
- `/me`
- `/nearby`
- `/p/[id]`
- `/places`
- `/places/add` *
- `/places/[id]` *
- `/post` *
- `/postups/[id]` *
- `/postups/[id]/chat`
- `/projects`
- `/projects/agent`
- `/projects/new` *
- `/projects/[id]`
- `/projects/[id]/update` *
- `/report`
- `/settings` *
- `/u/[username]`

`/api/*` and `/auth/*` stay on the host. They are not part of the static build.

## Auth in the webview

Bundled mode uses cookies, not a bearer token.

`POST /api/auth/native` already checks an Apple or Google ID token, creates a session, and sets the httpOnly cookie `auth-session` (`SameSite=Lax`). It does not return the token. `src/hooks.server.ts` only reads that cookie. A bearer header would need a foundation change: return the token from `/api/auth/native`, and accept `Authorization` in the hook.

The webview origin is local, so a browser would not send a Lax cookie to `https://postup.now`. Bundled mode turns on `CapacitorHttp` and `CapacitorCookies`. `src/lib/native.ts` rewrites same-origin `/api` and `/auth` fetches to `VITE_API_ORIGIN` and sends cookies. Page navigations stay on the device. Remote mode does not enable those plugins, because the webview is already on `postup.now`.

`signInWithProvider('apple' | 'google')` in `$lib/native` is the login hook for the shell. On the website it returns `{ ok: false, reason: 'web' }` and does not call the API, so Apple and Google stay on `/auth/:provider`. Inside Capacitor it looks up `SignInWithApple.authorize` or `GoogleAuth.signIn` only when `Capacitor.isPluginAvailable` says that plugin is in the binary. Those packages are not installed. A missing plugin returns `{ ok: false, reason: 'unavailable' }`, and the login screen should use the same `/auth/:provider` redirect. A relative `/auth/...` navigation is not rewritten; only `fetch` is. The hosted fallback is `https://postup.now/auth/:provider`.

When a plugin returns an ID token, the function POSTs `{ provider, idToken, name }` to `/api/auth/native` with credentials. Success is `{ ok: true, expiresAt }`. The cookie is set by that response. A closed sheet is `{ ok: false, reason: 'cancelled' }`. Anything else is `reason: 'error'` with `message`. Password login is a separate `POST /api/auth/password` and is not part of this function.

Server form actions (`?/photo` and the rest) still post to the local shell. They start working when those screens call `/api` instead.

## Android

Debug toolchain used on dev-vm, installed outside the worktree:

- JDK 21: `/usr/lib/jvm/java-21-openjdk-amd64` (Gradle asks for language level 21)
- Android SDK: `~/Android/Sdk` (cmdline-tools, platform 35, build-tools 35.0.0, and build-tools 34 which Gradle pulled in)
- `android/local.properties` points at that SDK. It is gitignored.

```bash
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
export ANDROID_HOME=$HOME/Android/Sdk
pnpm run build:app
CAP_MODE=bundled pnpm exec cap sync android
cd android
./gradlew assembleDebug
```

The debug APK is `android/app/build/outputs/apk/debug/app-debug.apk`. Release builds need a keystore that is not in this repo. Do not commit one.

Checked on 2026-11-28 from the APK itself, not from a running device:

- Package `now.postup.app`, versionName `1.0`, compileSdk 35, minSdk 23, targetSdk 35
- Permissions: internet, coarse location, fine location, post notifications
- App Links intent filters for `https://postup.now` prefixes `/p/`, `/projects/`, `/postups/`
- `assets/public/index.html` and the `/_app` bundle are inside the APK
- `assets/capacitor.config.json` has `webDir: build-app`, `CapacitorHttp.enabled`, and `CapacitorCookies.enabled`

Not checked, because this machine has no `/dev/kvm`, no emulator image, and `adb devices` listed nothing:

- install and launch
- the location prompt
- push registration
- opening a `https://postup.now/p/...` link

`google-services.json` is not in the tree. Without it the Google Services plugin is skipped and FCM will not issue a device token. The debug keystore on dev-vm (created by this Gradle build, store password `android`, alias `androiddebugkey`) has SHA-256:

```
AF:F7:A2:F1:F3:81:BE:B8:A1:D9:E8:82:FE:74:6C:9A:EA:4E:B2:BC:33:6D:67:4B:64:F5:0A:63:A8:4E:31:77
```

Put that in `ANDROID_CERT_SHA256` only for debug App Links. `/.well-known/assetlinks.json` returns an empty list until that env var is set. A release fingerprint is a different value and does not exist yet.

## iOS

`ios/` is the Capacitor Xcode project. It was added on Linux, so CocoaPods did not run (`pod` and `xcodebuild` are absent). On a Mac:

```bash
pnpm install
pnpm run build:app
CAP_MODE=bundled pnpm exec cap sync ios
cd ios/App
pod install
open App.xcworkspace
```

Use the workspace, not the xcodeproj, once Pods exist.

Already in the project:

- Bundle id `now.postup.app` (must match `APPLE_BUNDLE_ID`)
- `NSLocationWhenInUseUsageDescription` for the location prompt
- `UIBackgroundModes` includes `remote-notification`
- `ios/App/App/App.entitlements`: associated domain `applinks:postup.now`, and `aps-environment` = `development`
- Deployment target iOS 14

iOS has no plist string for the notification permission prompt. The system dialog does not take one.

Universal Links only resolve after `APPLE_TEAM_ID` is set. `/.well-known/apple-app-site-association` returns no app id without `APPLE_TEAM_ID` and `APPLE_BUNDLE_ID`. The Apple Developer portal also has to enable Associated Domains and Push Notifications on the app id, and a provisioning profile has to include them. Nothing is signed here. `aps-environment` stays `development` until a release profile needs `production`.

dev-vm cannot build this. On 2026-11-29 Martin put iOS on hold. Testing is the website until the PM says otherwise. Do not SSH to mainbookair. Do not create an Apple account or buy a certificate.

## Config that exists vs config that is missing

Present:

- Capacitor config, Android project, iOS project, native bridges, `/api/auth/native`, `/api/devices`, the FCM sender hook, and the well-known link files
- A debug Android keystore on dev-vm only (see the fingerprint above)

Missing, and not invented here:

- Release keystore and Play App Signing
- `google-services.json` (Firebase Android app)
- `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY`
- `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID`
- Sign in with Apple and Google Capacitor plugins (`SignInWithApple`, `GoogleAuth`). `signInWithProvider` returns `unavailable` until they are in the binary
- `APPLE_TEAM_ID`, an APNs key, a distribution certificate, and a provisioning profile
- `ANDROID_CERT_SHA256` in the server environment
- An iOS build, and any on-device check of install, launch, deep link, location, or push
