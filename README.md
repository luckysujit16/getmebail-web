# GetMeBail — Lawyer & Client Platform (Next.js website + API)

A black-and-white static website where clients reach lawyers **only through the platform**.

- Clients pay **one fixed fee per case**.
- The platform pays the lawyer the fee **minus an aggregator service charge (minimum 5%)**.
- Lawyers who **share a higher aggregator service charge rank higher** and receive more case requests.

Built with Next.js 15 (App Router), React 19, TypeScript and Tailwind CSS. Lawyer data comes from a MySQL database (XAMPP). The same Next.js server also hosts the JSON API used by the mobile app (`app/api`).

## Requirements

- Node.js 18.18 or newer (20+ recommended)

## Database (MySQL / XAMPP)

1. Start MySQL (and Apache, for phpMyAdmin) in the XAMPP Control Panel.
2. Open http://localhost/phpmyadmin, click **Import**, choose `database/schema.sql`. This creates the `getmebail` database with sample lawyers. Importing again wipes and recreates it.
3. Connection settings are in `.env.local` (XAMPP default: user `root`, no password).

## API (used by the mobile app)

| Method | Path | What it does |
| --- | --- | --- |
| GET | /api/health/ | Checks the database connection |
| GET | /api/lawyers/?q=&area= | Active lawyers, ranked by aggregator service charge tier, then rating and experience |
| GET | /api/lawyers/:id/ | One lawyer |
| GET | /api/cases/ | All cases (per-client once login exists) |
| POST | /api/cases/ | Book a case: `{ lawyerId, title, description }`. Payment is simulated for now. |

The fee split is calculated on the server from the database and saved on the case (`service_charge_amount`, `lawyer_payout`), with a pending row in `payouts`.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Build for production

```bash
npm run build
```

Then run it with `npm run start`. The site needs a Node.js host (Vercel, a VPS, or cPanel with Node.js support) that can reach your MySQL database:

```bash
npm run start
```

## Pages

The website has **no login or sign-up**. Accounts, case requests, payments, payouts and the lawyer dashboard belong in the Android and iOS apps. Every "Request" and "Join" button on the site sends people to the Get the app page.

| Route | What it does |
| --- | --- |
| `/` | Home: hero, fee split, top-ranked lawyers, practice areas, app download section |
| `/how-it-works/` | Client and lawyer steps, money flow, ranking tiers |
| `/lawyers/` | Directory with search, filters, sorting ("Recommended" = aggregator service charge boost ranking) |
| `/lawyers/[id]/` | Lawyer profile with one-time case fee and "Request in the app" |
| `/pricing/` | Aggregator service charge explainer, fee calculator, tier table, FAQ |
| `/for-lawyers/` | Lawyer pitch and an aggregator service charge simulator showing payout and live rank |
| `/get-the-app/` | App Store and Google Play download page (shows the chosen lawyer when opened from a profile) |

## App store links

Edit `lib/app.ts`: put your real App Store and Google Play URLs in `APP_STORE_URL` and `PLAY_STORE_URL`, and set `APP_RELEASED = true` to hide the "Coming soon" label.

## Design

Futuristic black-and-white theme: dark background, animated perspective grid, glass cards, glowing buttons and a short boot intro (shown once per browser session). Fonts (Space Grotesk, Inter, JetBrains Mono) are loaded with `next/font`, so the first build needs an internet connection. Animations are turned off automatically for users who prefer reduced motion.

## Where to change things

- `lib/commission.ts` — minimum/maximum aggregator service charge, tiers, ranking formula, visibility multiplier, currency format
- `lib/lawyers.ts` — mock lawyer data and practice areas
- `app/globals.css` and `tailwind.config.ts` — theme (black & white, glass, glow, grid animations)
- `components/HeroVisual.tsx`, `components/Logo.tsx`, `components/BootScreen.tsx` — hero graphic, logo and intro screen

## Ranking formula

```
score = (service_charge − 5) × 4 + rating × 6 + min(experience, 25) × 0.2
```

Aggregator service charge is the biggest factor, but rating and experience still count.

## Going live later

This is a static front end. To take real payments and payouts you would add a backend (for example Next.js API routes or a separate server), a database, authentication and a payment gateway with split payouts (such as Razorpay Route or Stripe Connect).
