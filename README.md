# VueTrack — unofficial Helthjem tracker

Monorepo with a Hono API and Vite/React website. Tracks Helthjem parcels via the public GraphQL endpoint, with magic-link sign-in, in-app alerts, and browser push (FCM-ready for Android later).

Branded in the **vu.je / VueVPN** visual language. **Not affiliated with Helthjem.**

Live site: [track.vu.je](https://track.vu.je)

## Screenshots

### Web

<p align="center">
  <img src="docs/screenshots/web-landing.jpg" alt="VueTrack landing page" width="720" />
</p>

<p align="center">
  <img src="docs/screenshots/web-signin.jpg" alt="VueTrack magic-link sign-in" width="720" />
</p>

### Android

<p align="center">
  <img src="docs/screenshots/android-parcels.jpg" alt="Android parcels list" width="280" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/android-detail.jpg" alt="Android parcel detail" width="280" />
</p>

## Apps

| Path | Role |
|------|------|
| `apps/api` | Auth, parcels, notifications, poller, Web Push / FCM, public track endpoint |
| `apps/web` | VueTrack website (magic link, dashboard, alerts, settings, lab) |
| `apps/android` | Kotlin/Compose app (magic link, parcels, SMS auto-add, FCM) |

## Quick start

```bash
npm install
cp apps/api/.env.example apps/api/.env   # then fill SMTP + secrets
npm run db:migrate
npm run vapid:generate                   # paste keys into apps/api/.env
npm run dev
```

- Web: http://localhost:5173
- Production: https://track.vu.je (nginx + `vuetrack` systemd on tmserv)
- Vite proxies `/api`, `/v1`, and `/health` to the API so auth cookies stay same-origin

## Magic-link email (Purelymail SMTP)

```
SMTP_HOST=smtp.purelymail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=login@vu.je
SMTP_PASS=...
EMAIL_FROM=VueTrack <login@vu.je>
BETTER_AUTH_URL=http://localhost:5173
WEB_ORIGIN=http://localhost:5173
```

If SMTP is missing, the magic-link URL is printed in the API console instead.

## Public tracking (no auth)

```bash
curl http://localhost:3000/v1/track/370724763655203321
```

## Authenticated API (cookie or Bearer)

| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/me` | Current user |
| GET/POST | `/v1/parcels` | List / add (`pickupCode` optional on create) |
| GET/PATCH/DELETE | `/v1/parcels/:id` | Detail / update pickup code / remove |
| POST | `/v1/auth/mobile/verify` | Exchange magic-link token → Bearer session |
| GET | `/v1/notifications` | In-app feed |
| GET | `/v1/notifications/stream` | Live SSE alerts |
| POST | `/v1/notifications/:id/read` | Mark one read |
| POST | `/v1/notifications/read-all` | Mark all read |
| GET | `/v1/push/vapid-public-key` | Public |
| POST/DELETE | `/v1/devices` | Web Push now; `channel: "fcm"` later |
| GET/POST | `/v1/lab/*` | Signed-in test panel APIs |

### Android (`apps/android`)

Default APK talks to **https://track.vu.je**. USB debug against a local API:

```bash
adb devices
adb reverse tcp:3000 tcp:3000
cd apps/android
.\gradlew.bat :app:installDebug -PapiBaseUrl=http://127.0.0.1:3000
adb shell am start -n je.vu.vuetrack/.MainActivity
```

- Magic-link email uses an **HTTP** Android button (`http://127.0.0.1:3000/v1/auth/mobile/open?token=…`) because Gmail blocks `vuetrack://` taps. That page opens the app.
- App verifies via `POST /v1/auth/mobile/verify` and stores the Bearer token. You can also paste the link/token on the sign-in screen.
- SMS permission (Settings) can auto-add tracking numbers / pickup codes.
- FCM: project `vuetrack-app` — `apps/android/app/google-services.json` + `FIREBASE_SERVICE_ACCOUNT_PATH` (see `apps/api/secrets/`, gitignored).

## Notifications note (Vivaldi)

Chrome/Vivaldi Web Push uses Google FCM. If FCM is blocked, live in-tab toasts still work while VueTrack is open. For OS toasts in Vivaldi: allow site notifications, and enable **Vivaldi** under Windows Settings → System → Notifications.

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | API + web |
| `npm run db:migrate` | Apply SQLite migrations |
| `npm run vapid:generate` | Print VAPID keys |
| `npm run build` | Build both apps |
