# VueTrack

Unofficial Helthjem parcel tracker. Not affiliated with Helthjem.

Monorepo: Hono API, React web app, and Android client. Tracks parcels through Helthjem's public GraphQL API, with email sign-in, status polling, alerts, and push.

Site: [track.vu.je](https://track.vu.je)

## License

[GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0). Copyleft: if you run a modified version as a network service, you must offer the corresponding source to users.

## Screenshots

### Web

<p align="center">
  <img src="docs/screenshots/web-landing.jpg" alt="VueTrack landing page" width="720" />
</p>

<p align="center">
  <img src="docs/screenshots/web-signin.jpg" alt="VueTrack sign-in" width="720" />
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
| `apps/web` | Website (sign-in, dashboard, alerts, settings, lab) |
| `apps/android` | Kotlin/Compose app (sign-in, parcels, SMS auto-add, FCM) |

## Quick start

```bash
npm install
cp apps/api/.env.example apps/api/.env   # fill SMTP + secrets
npm run db:migrate
npm run vapid:generate                   # paste keys into apps/api/.env
npm run dev
```

- Web: http://localhost:5173
- Production: https://track.vu.je
- Vite proxies `/api`, `/v1`, and `/health` to the API (same-origin cookies)

## Email sign-in (SMTP)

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

Without SMTP, the sign-in URL is printed in the API console.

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
| POST | `/v1/auth/mobile/verify` | Exchange sign-in token for Bearer session |
| GET | `/v1/notifications` | In-app feed |
| GET | `/v1/notifications/stream` | Live SSE alerts |
| POST | `/v1/notifications/:id/read` | Mark one read |
| POST | `/v1/notifications/read-all` | Mark all read |
| GET | `/v1/push/vapid-public-key` | Public |
| POST/DELETE | `/v1/devices` | Web Push or `channel: "fcm"` |
| GET/POST | `/v1/lab/*` | Signed-in test panel APIs |

### Android (`apps/android`)

Default APK uses **https://track.vu.je**. For a local API over USB:

```bash
adb devices
adb reverse tcp:3000 tcp:3000
cd apps/android
.\gradlew.bat :app:installDebug -PapiBaseUrl=http://127.0.0.1:3000
adb shell am start -n je.vu.vuetrack/.MainActivity
```

- Sign-in email uses an HTTP open link (`http://127.0.0.1:3000/v1/auth/mobile/open?token=...`) because Gmail blocks `vuetrack://`. That page opens the app.
- App verifies with `POST /v1/auth/mobile/verify` and stores the Bearer token. You can also paste the link or token on the sign-in screen.
- SMS permission (Settings) can auto-add tracking numbers and pickup codes.
- FCM: project `vuetrack-app`. Client config is `apps/android/app/google-services.json`. Server key path is `FIREBASE_SERVICE_ACCOUNT_PATH` (under `apps/api/secrets/`, gitignored).

## Notifications note (Vivaldi)

Chrome/Vivaldi Web Push goes through Google FCM. If FCM is blocked, in-tab toasts still work while VueTrack is open. For OS toasts in Vivaldi: allow site notifications, and enable **Vivaldi** under Windows Settings → System → Notifications.

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | API + web |
| `npm run db:migrate` | Apply SQLite migrations |
| `npm run vapid:generate` | Print VAPID keys |
| `npm run build` | Build both apps |
