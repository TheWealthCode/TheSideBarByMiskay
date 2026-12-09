# The Side Bar by Miskay — ordering platform

Customer website, staff portal and editor (admin) portal for The Side Bar by Miskay, Lekki Phase 1, Lagos.
One Next.js 14 app (App Router, TypeScript, Tailwind). **Redis (Upstash) is the only database.** Deploys to Vercel from GitHub.

| Site | URL | Who |
|---|---|---|
| Customer website | `/` | Customers |
| Staff portal | `/staff` | Kitchen, order managers, inventory staff |
| Editor portal | `/admin` (also reachable at `/editor`) | Owner and editors |

## What it does
- Menu loaded from the supplied PDF (~110 items), with sizes, options, "leave out" choices and 18+ flags for alcohol.
- Checkout with **delivery or pickup** (zones/fees, free-above, minimum order, pickup scheduling, coupons). Prices, availability and stock are re-checked on the server; the browser is never trusted.
- **Payment is by WhatsApp** (+2349046146129): after ordering, the customer taps "Pay on WhatsApp" with the order summary and total pre-filled. Staff mark "payment received"; preparation is blocked until then (switchable in Settings → Ordering). No bank details are stored in the site.
- Live staff board (polls every 4 s, sound alert), confirm / reject / prepare / ready / dispatch / pickup / complete, internal notes, audit log, refunds flagged when a paid order is rejected or cancelled.
- **Ingredient and product availability** toggles for staff; an out-of-stock *essential* ingredient switches off every dish that needs it, and the customer menu refreshes every ~20 s. Optional counted stock uses an atomic Redis counter so nothing oversells.
- Google Maps embed, **Get Directions** and **Open in Google Maps** (home page and /location; preview in Settings → Location).
- Scroll animation on the home page: React Three Fiber + drei loading `public/models/short-rib-messy-burger.glb`, GSAP ScrollTrigger scrubbing the layers, Lenis smooth scroll driven by GSAP's ticker, and GLSL shaders (cheese melt, steam, background). Falls back to a static stack for reduced-motion, no WebGL or lost GPU context.
- Customer accounts (optional), saved cart, order history. Separate login cookies for customer / staff / admin, bcrypt, rate limiting, CSRF Origin check, security headers, `noindex` on staff/admin.

## 1. Set up Redis (Upstash)
1. Create a free database at upstash.com (or add the Upstash integration in Vercel).
2. Copy the REST URL and token into `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (the Vercel names `KV_REST_API_URL` / `KV_REST_API_TOKEN` also work).
3. Turn on Upstash's daily backup (paid) or export periodically — Redis is your only copy of orders.
The menu is seeded automatically on first request.

## 2. Environment variables
See `.env.example`. Required: the two Redis variables, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. Optional: `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_SITE_URL`.

**First owner login:** while no admin exists, signing in at `/admin/login` with exactly `ADMIN_EMAIL` / `ADMIN_PASSWORD` creates the owner. Then create real accounts under Editor accounts / Staff accounts and remove those two variables.

## 3. Google Maps
Works with no key (keyless embed). For the official embed create a *browser* key restricted to your domain and to the **Maps Embed API**. Then in the editor go to **Settings → Location** and enter the exact latitude/longitude (or a Maps share link / Place ID). Until coordinates are entered the map and directions use the address text.

## 4. Run locally
```bash
npm install
cp .env.example .env.local   # fill it in
npm run dev
npm test        # order-logic tests against an in-memory Redis (no network)
npm run typecheck
```
`npm run build:model` regenerates the burger .glb (needs Python + numpy). Replace `public/models/short-rib-messy-burger.glb` with a photoreal model any time; keep node names `bun_bottom, short_rib, coleslaw, cheese, bun_top, sesame, fries, fries_box` so the scroll animation can move each layer.

## 5. Deploy (GitHub → Vercel)
1. Push this folder to a GitHub repo (or upload it on github.com → Add file → Upload files).
2. Vercel → Add New Project → import the repo (framework: Next.js, no build settings needed).
3. Add the environment variables, deploy. Set `NEXT_PUBLIC_SITE_URL` to the final domain and redeploy.
4. Staff tablet: open `/staff`, sign in, tap the bell once so the browser allows sound.

## Things the owner must fill in (not invented)
- **Short Rib Messy Burger price** — no price was supplied, so it is shown as "Price coming soon" and cannot be added to the cart. Set the price in Editor → Menu and tick "Can be ordered online".
- **Opening hours, map coordinates, delivery fee/zones, Instagram, phone** — set in Editor → Settings. Hours stay hidden until you tick "Hours are confirmed".
- **Menu price scale** — the PDF prices (e.g. "15") were read as ₦15,000. Check the menu once and correct any item in Editor → Menu.
- Privacy / terms pages are plain-language drafts; have them reviewed.

## Known limits
- No email provider: password resets are owner-issued links (Editor → accounts → Reset link), and notifications are in-dashboard plus WhatsApp links. Staff must tap the WhatsApp button to message a customer; nothing is sent automatically.
- Payment confirmation is manual (staff mark "payment received"). There is no card gateway by design.
- Live updates use short polling (4 s staff / 8 s customer tracking / 20 s menu), not websockets, so it works on Vercel serverless.
- `next.config.mjs` currently has `typescript.ignoreBuildErrors: true`; run `npm run typecheck` after `npm install` and then remove that flag.
- The .glb is a procedurally generated stylised burger, not a photograph.
- It is one deployment serving three areas, not three separate projects.
