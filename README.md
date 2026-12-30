<p align="center">
  <img src="docs/assets/rune-hero.svg" alt="Rune — Personal & Family Expense Tracker" width="100%" />
</p>

<p align="center">
  <a href="https://rune-expense-tracker.vercel.app"><img src="https://img.shields.io/badge/Live_Demo-Vercel-111113?style=flat-square&logo=vercel&logoColor=white" alt="Live Demo" /></a>
  <a href="https://github.com/dinesh4o/rune/releases/latest"><img src="https://img.shields.io/badge/Release-v1.0.0-FFB800?style=flat-square" alt="Release v1.0.0" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-22C55E?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=0A0A0C" alt="React 19" />
  <img src="https://img.shields.io/badge/Supabase-Auth_%26_RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Android-Capacitor_APK-3DDC84?style=flat-square&logo=android&logoColor=white" alt="Android Capacitor APK" />
</p>

<p align="center">
  <b>Rune</b> is an open-source, mobile-first personal &amp; family expense tracker designed with fluid liquid gestures, warm light &amp; obsidian dark themes, Supabase backend sync, Google Drive backups, and live OTA updates for Android.
</p>

---

## Highlights

- **Lift-to-Add Transactions** — Single-screen amount keypad with vertical aura confirmation (silver chrome in light mode, Frost OLED glow in dark mode), text-only quick note chips, and rolling account drum picker.
- **Full-Screen Liquid Gestures** — Pull down anywhere on Home for the glossy card carousel tray; swipe up anywhere on Home to launch quick Pay. Tap any card once to log straight against it.
- **4-Step Card & Wallet Setup** — No hardcoded demo cards. Add Debit, Credit, Savings, or Cash wallets with live card preview, network badge, balance, and finish picker.
- **Theme-Synced Everywhere** — Warm Light (`#F7F7F5`) default & Obsidian Dark (`#07070A`) across web, splash, auth, onboarding, transaction receipts, and native Android status/navigation bars.
- **Searchable Currency Wheel** — Momentum semicircular SVG dial with instant search by currency name, code, or symbol.
- **Subscriptions Tracker** — Real brand logos, custom logo upload, billing cycle pills, and dynamic *Paid from* account selector.
- **Real Backups & Export** — Explicit `drive.file` OAuth Google Drive backup upload, local JSON snapshot download/restore, and CSV export.
- **Family & Pricing Model** — Free starter tier (`50` entries/mo, `2` cards, `3` subs), Individual unlimited plan, and Spotify-style Family plan (`4` seats included + extra seat add-on).
- **Zero-Reinstall OTA Updates** — The Android APK loads live updates from Vercel via Capacitor with offline PWA caching and an in-app update banner for newer native releases.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| UI & Motion | React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide |
| Build & PWA | Vite 8, `vite-plugin-pwa` (Workbox offline precaching) |
| Backend & Auth | Supabase (Postgres 17, Row Level Security, Email + Google OAuth PKCE) |
| Cloud Backup | Google Drive REST API (`drive.file` scope) + JSON/CSV |
| Mobile Packaging | Capacitor Android (edge-to-edge safe insets + deep-link OAuth) |
| Hosting & OTA | Vercel production deployment + `/version.json` update manifest |

---

## Quick Start

```bash
git clone https://github.com/dinesh4o/rune.git
cd rune
npm install --legacy-peer-deps
cp .env.example .env
```

Fill in `.env`:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
VITE_PUBLIC_SITE_URL=https://your-app.vercel.app
```

Run locally:

```bash
npm run dev       # http://localhost:3000
npm run lint      # TypeScript check
npm run build     # Production build -> dist/
```

---

## Supabase Setup

1. Create a Supabase project and copy your **URL** and **Publishable Key** into `.env`.
2. Open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql) — creates all 12 RLS-hardened tables, indexes, triggers, and equal-access family policies.
3. Under **Authentication → URL Configuration**, set your **Site URL** and **Redirect URLs**:
   - `https://rune-expense-tracker.vercel.app/`
   - `app.rune.tracker://auth/callback`
   - `http://localhost:3000/`
4. Optionally enable **Google** under **Authentication → Providers → Google** (for Google sign-in & Drive backups).

---

## Android APK & Live OTA Updates

Pre-built release APKs are published in [**GitHub Releases**](https://github.com/dinesh4o/rune/releases/latest) under the **rune** release pack:

- `rune-v1.0.0-android.apk` — Installable Android APK (OTA enabled)
- `rune-v1.0.0-web.zip` — Production web bundle
- `SHA256SUMS.txt` — Integrity checksums

To build locally with JDK 21 + Android SDK:

```bash
npm run android:sync
cd android
./gradlew assembleDebug --no-daemon
```

Or trigger the included GitHub Actions workflow [`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml).

---

## Contributing & License

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md).

Released under the [MIT License](LICENSE).
