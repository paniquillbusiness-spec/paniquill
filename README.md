# Paniquill website (phase 1)

Angular front end + NestJS API + PostgreSQL, all in one project, packaged with Docker so it can run on almost any host.

> **Status (23 Oct 2026): every public, account and Journal Hub page now matches the Figma "Website Design_Final Version" (desktop) and "Redesign v2" (phone). What changed and what was left out on purpose: docs/figma-diff.md.** Earlier: Milestone 2 done (see docs/nav-audit.md). Earlier status, Milestone 1: both the website and the API build with no errors and run together against a real PostgreSQL database. Tested: signup, login, 7-day trial, hub access, admin-only pages, server-side order pricing, validation. Not yet tested: Docker (no Docker in the build workspace; run `docker compose up --build` on your laptop). The look is still the first draft; Milestone 2 rebuilds it to match Figma.

> Fonts are bundled with the site (no Google Fonts), so it also works offline.

## What phase 1 includes

- Public pages: Home, Shop, Product, Cart + delivery address, Therapy, About, Blog, Contact, Privacy and Terms
- Accounts: sign up, log in, log out (passwords hashed with bcrypt, login via JWT)
- **7-day free trial** for Journal Hub, stored per account (`trialEndsAt`); after that access needs an active paid plan (`planActiveUntil`)
- Shop: products from the database, cart saved in the browser, orders saved with prices always calculated on the server
- Admin page (`/admin`): stats, orders (change status), users, products, contact messages. The admin API has no way to read private journal content
- Contact form saved to the database, rate limiting on login/signup/contact

## Not built yet (next phases)

- Razorpay payments and paid plans (orders are saved as `pending` for now)
- The four Hub tools, the AI chatbot with memory, and reminder notifications
- Editing products and writing blog posts from the admin page
- Real photos and graphics (grey placeholders are marked), mobile-specific polish, server-side rendering for SEO
- Therapist profiles and booking, login by Google, password reset emails

## Run it locally

Needs Node 22+ and Docker.

**Everything with Docker**

```bash
cp .env.example .env      # then edit the passwords inside
docker compose up --build
```

Fill in `SSR_SECRET` in `.env` too (any long random text). Open http://localhost:8080 and log in at /login with `ADMIN_EMAIL` / `ADMIN_PASSWORD` to reach /admin.

**Development (hot reload)**

```bash
# 1) a database
docker run -d --name pq-db -p 5432:5432 -e POSTGRES_USER=paniquill -e POSTGRES_PASSWORD=paniquill -e POSTGRES_DB=paniquill postgres:16-alpine

# 2) the API
cd api && cp .env.example .env && npm install && npm run start:dev

# 3) the website (new terminal)
cd web && npm install && npm start     # http://localhost:4200, /api is proxied to port 3000
```

## Deploying

Step-by-step guides in plain language:

1. **[docs/deploy-render.md](docs/deploy-render.md)**: easiest way, no server to manage (start here).
2. **[docs/deploy-vps.md](docs/deploy-vps.md)**: your own server with Docker (cheaper at scale, more to look after).
3. **[docs/backups.md](docs/backups.md)**: nightly backups and how to restore them.
4. **[docs/security-review.md](docs/security-review.md)**: what was checked, what is open.

How it fits together: the **web** service builds pages on the server (good for Google) and passes `/api` and `/uploads` to the private **api** service, which talks to PostgreSQL. Tables are created by **migrations** when the API starts (`DB_SYNC=false`). Only set `DB_SYNC=true` on a throwaway test database.

## Things to confirm before launch

- Prices: Journal ₹2,500 and Care in a Box ₹499 (confirmed, no discount). The "Complete Healing Bundle" is ₹2,999 (journal + box) as a placeholder until you choose a bundle price.
- Product prices are only seeded into an empty database. If you already ran the app with older prices, reset the dev data (`docker compose down -v`, or drop the `products` table) and start again, or change the prices with `PATCH /api/products/:id` as admin.
- Final contact email and phone (`web/src/app/site.ts`), to be decided later.
- Privacy policy and terms text, reviewed by a lawyer (India's DPDP Act applies to health-related personal data).

## Folder map

```
api/src/auth      login, signup, JWT, role guard
api/src/users     users + the trial/plan access rule (users.service.ts)
api/src/hub       trial-gated endpoints (HubAccessGuard)
api/src/products  catalogue + seed data
api/src/orders    orders (server-side pricing)
api/src/admin     admin-only endpoints
web/src/app/pages one file per page
web/src/styles.scss  brand colours, fonts, buttons, responsive grid
```

## Milestone 3 (payments) - how to test
- Razorpay: put `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (test mode keys) in `.env`, restart. In the Razorpay dashboard add a webhook to `<your site>/api/payments/webhook` for `payment.captured` and `order.paid`, and put its secret in `RAZORPAY_WEBHOOK_SECRET`.
- Server-side checks are tested with simulated signatures: bad signature rejected, good one marks the order paid once, stock goes down once, a confirmation email is sent (logged until `BREVO_API_KEY` and `MAIL_FROM_EMAIL` are set).
- NOT tested here: the live Razorpay payment window (the build workspace cannot reach Razorpay).
- Plans: create them with `POST /api/admin/plans` until the admin screen exists (Milestone 6). Paying extends `planActiveUntil`.
- Google sign-in: set `GOOGLE_CLIENT_ID`; the button appears on Login/Sign up.
- Still to do from the brief: discount codes, the GST on/off switch, invoices (they need the admin settings screen).

## Milestone 4 (Journal Hub tools)
- Private data (meter answers, prompt writing, moods and notes) is encrypted in the API before it is saved (AES-256-GCM). Set `DATA_ENCRYPTION_KEY` (a long random string) in production, the API refuses to start without it. Never change it after real data exists, or old entries become unreadable. In development a key is derived from `JWT_SECRET`.
- Anxiety Meter score and band are computed in plain code (GAD-7). The explanation texts are fixed (AI-written explanation comes with the companion in Milestone 5). The helpline number is blank until you confirm the real one (`web/src/app/site.ts`).
- Daily reminder emails run inside the API (checks every minute). Needs email set up to really send.

## Milestone 5 (AI companion)
- The companion calls the Claude API **only from the server** (`ANTHROPIC_API_KEY` in `.env`, never in the browser). Optional: `COMPANION_MODEL`, `COMPANION_DAILY_MESSAGES` (default 30 per person), `COMPANION_MONTHLY_TOKEN_CAP` (default 2,000,000 tokens for the whole site, your spending cap).
- Safety: crisis words are checked in plain code BEFORE any AI is called; the model also flags crisis on its own. Either way the normal chat stops, a caring message and your helpline (`site.ts`, still blank until you confirm the number) are shown, and the site records only THAT it happened (no message text).
- Memory: short private summaries of past chats, plus recent mood check-ins and reflections, are given to the companion. People can view and delete the summaries on the chat screen. Everything is encrypted at rest.
- Test set: `api/test/companion-conversations.json` (40 conversations, 10 crisis). Run `cd api && npm run build && node scripts/companion-eval.js`. Without a key it tests the crisis-word layer (40/40 pass). With `ANTHROPIC_API_KEY` set it also runs the real model.
- NOT tested here: the real Claude API (my workspace cannot reach it). The chat flow, limits, memory and safety were tested against a simulated model.
- **A licensed therapist must review the companion's written instructions (`api/src/companion/companion.content.ts`) and the safety message before launch.**

## Milestone 6 (Admin area)

Sign in as the admin and open **/admin**. Sections: Dashboard, Orders, Products, Users & plans, Blog, Therapists, Messages, Settings.

- **Orders**: change status, add courier and tracking number. Saving as "shipped" emails the customer.
- **Products**: add or edit a product, price, original price, stock, show/hide, upload photos (JPG, PNG, WebP or GIF up to 4 MB; the server checks the real file type and gives it a random name). Photos live in the `uploads` Docker volume, so they survive restarts and redeploys.
- **Users & plans**: give a member extra free days (special cases), create and hide Hub plans. You decide the names, prices and lengths; nothing is for sale until you add a plan.
- **Blog**: write in Markdown, save as draft or publish. Only cleaned text reaches the public page.
- **Therapists**: add real therapists only, with photo, fee and bio; reorder; switch off or delete.
- **Messages**: mark as handled.
- **Settings**: GST switch (off by default) and discount codes (percent or rupees, end date, max uses). Codes count as used only after the order is paid.
- Customers see a discount-code box at checkout, discount and GST lines, tracking details, and a "Download invoice" button (PDF) for paid orders.
- Invoice header uses optional `SELLER_NAME`, `SELLER_ADDRESS`, `SELLER_GSTIN` in `.env`. Leave GSTIN blank until you are registered.
- Admin pages never show journal entries, moods, meter results or chats.

Not built yet from the brief's admin list: reviews approval, newsletter export screen, staff roles, refunds, Hub-prompt approval screen, admin email alerts. They are planned in later passes.

## Milestone 7 (Therapy booking)

**How it works for people**
- On a therapist's page, pick a day and time (shown in IST) and book a full paid session, or book the free 15-minute discovery call (one per therapist).
- Paid sessions use Razorpay. The time is held for 15 minutes while paying. A confirmation email is sent, then reminders 24 hours and 1 hour before.
- My sessions (account): join the video call, reschedule once (up to 24 hours before), or cancel. Cancel 24 hours or more before and the refund is automatic. Inside 24 hours there is no refund (admin can override).
- If a therapist cancels, the client is always refunded in full.

**For therapists:** the owner opens Admin > Therapists > **Create login**, enters the therapist's email, and they get an email to choose a password. They then use the **Therapist portal** (menu after login): Today, Sessions (add a video link, mark done, cancel), Availability (weekly times, days off, discovery calls on/off), My profile. Therapists see only the client's first name, time and type. No notes or chats are kept on the site.

**For the owner:** Admin > Bookings lists everything (cancel with or without refund) and shows a monthly **payout report** (what each therapist earned from completed paid sessions), so you can pay therapists yourself. Booking alerts go to your ADMIN_EMAIL.

**Things I could not test here:** live Razorpay payment and refund (tested against a stand-in server), real emails (logged only). Before launch, test a paid booking and a refund in Razorpay test mode.
**Owner decisions still needed:** each therapist's session fee, commission/agreements (legal review), and real therapist details. Nothing is shown until you add them.


## Milestone 8 (installable app, search engines, backups, security)

- **Server-side rendering** (Angular SSR): public pages (home, shop, product, therapy, blog, about, contact, legal) are built on the server. Private pages (account, Journal Hub, admin, checkout, therapist area, login) are browser-only and marked `noindex`.
- **Search-engine files**: `/robots.txt` and `/sitemap.xml` are generated (the sitemap lists only published posts, active products and active therapists). Each product, article and therapist page sets its own title, description and share picture.
- **Installable app (PWA)**: `manifest.webmanifest`, icons made from your logo (placeholders: replace `web/public/icons/*` with proper 512px artwork), a service worker that only caches public files and shows a calm offline page. It never caches account or API data.
- **Visitor counting without cookies**: off by default. Set `ANALYTICS_PROVIDER` (`plausible` or `umami`) and `ANALYTICS_ID` in `.env` to switch on.
- **Real database migrations** (`api/src/migrations`). After you change a table: `cd api && npm run build && npm run migration:generate -- src/migrations/Name`.
- **Account**: change name/password, download all my data, delete my account and everything in it.
- **Safety checks at startup**: in production the API refuses to start with weak or example secrets.
- **Rate limits behind a proxy**: `TRUST_PROXY` makes the limits count each visitor separately instead of everyone as one.
- **Angular 20** (security fixes). `http-proxy-middleware` has a dev-time advisory (`braces`) that cannot be triggered here because our patterns are fixed.
- **Backups**: `scripts/backup.sh` and `scripts/restore.sh` (restore tested on a copy: same users, orders and tables).

**Not testable in the build workspace**: Docker itself, Render, live Razorpay, real email, Google sign-in, the real Claude API.

## Milestone 9 (admin extras)

- **Refund a shop order** (Admin > Orders > "Refund order…", with a confirm step): full refund through Razorpay, order becomes cancelled, items go back in stock, customer is emailed. A second click cannot refund twice. Needs real Razorpay keys to work live (tested here with a stand-in Razorpay).
- **New-order alert**: when an order is paid, an email goes to `ADMIN_EMAIL` (needs Brevo set up).
- **Newsletter screen** (Admin > Newsletter): counts, recent sign-ups, and a CSV download of confirmed subscribers only.
- New database columns come with a migration (`OrderRefunds`).
- Still not built: customer reviews (and verified-buyer reviews), staff roles beyond admin, an approval screen for Hub prompts, gift options on the Care in a Box, choosing shipping countries, 2-step verification. Reviews need your rules first (who may review, moderation) and must only ever show real customer reviews.

## Step 2 (23 Oct 2026): the "Not built yet" list

**Staff roles** (Admin > Staff, only you can see it). Add someone by email and give them one role:
- *Full access*: everything except managing staff and the activity log.
- *Orders*: orders, shipping, tracking, refunds, packing slips.
- *Content*: products, blog, therapists, reviews, careers, Hub prompts.
- *Support*: messages, job applications, newsletter list, therapy bookings.

The server checks every request, so hiding a button is never the only protection. Every change made in Admin is listed in **Admin > Activity log** (who, when, what kind of change, never the content).

**2-step verification**: open My profile and choose *Set up 2-step verification*. Scan the QR code with Google Authenticator (or similar) and save the 8 backup codes. After that, logging in asks for the 6-digit code. Strongly recommended for you and all staff.

**Reviews**: only customers whose order is marked **Delivered** (a new status in Admin > Orders) can review that product, once. Nothing shows until you approve it in Admin > Reviews. Stars, the average and quotes then appear on the product page and the Shop.

**Careers**: add roles in Admin > Careers. People apply on the Careers page, the applications appear in Admin > Messages, and you get an email alert.

**Hub prompts**: the 20 reflection prompts I drafted are stored as *drafts*. Members see none until you approve them in Admin > Hub prompts (approve one by one or all at once, edit, archive or add your own). Please have a licensed therapist read them first.

**Gifts (Care in a Box)**: checkout has "Buying for a loved one?", with a gift note, a different delivery address, and "hide prices on the packing slip". Admin > Orders shows the gift details and has a *Packing slip (PDF)* button.

**Shipping countries**: Admin > Settings. India only (as now) until you tick more. Indian pincodes must be 6 digits.

**Database**: production runs the new migration `1792754918948-StaffReviewsCareersGifts` automatically on start (tested on a fresh database).

**Not testable here**: real emails (staff invites, application alerts) until Brevo is set up, and live payments. Gift orders were tested up to the payment window.
