# GetMeBail — Lawyer & Client Platform (static Next.js site)

A black-and-white static website where clients reach lawyers **only through the platform**.

- Clients pay **one fixed fee per case**.
- The platform pays the lawyer the fee **minus an aggregator service charge (minimum 5%)**.
- Lawyers who **share a higher aggregator service charge rank higher** and receive more case requests.

Built with Next.js 15 (App Router), React 19, TypeScript and Tailwind CSS. It uses `output: "export"`, so it builds to plain HTML/CSS/JS with no server. All data is mock data; there are no accounts or payments on the website.

## Requirements

- Node.js 18.18 or newer (20+ recommended)

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Build the static site

```bash
npm run build
```

The finished website is written to the `out/` folder. Upload that folder to any static host (Netlify, Vercel, GitHub Pages, S3, cPanel, etc.), or preview it locally:

```bash
npm run start      # serves ./out with `npx serve`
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
