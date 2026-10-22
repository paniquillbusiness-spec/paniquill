# Paniquill: master brief for Claude Code (FINAL, owner-approved decisions included)

Read this whole file, then README.md, before doing anything. This is the single source of truth for the full website.
The owner (Tejaswini) is NOT a developer. Explain things in simple language, say what you changed, and ask before decisions marked "ASK".
If this file changes, re-read it. Where this file and older code disagree, this file wins.

## 1. What Paniquill is

Paniquill is an anxiety-care brand. It sells the Paniquill Anxiety Management Journal (90-day guided journal, tagline "Turning Panic Into Pages"),
a "Care in a Box" gift box, offers therapist matching and in-app therapy booking, and gives members a digital Journal Hub of self-care tools with an AI companion.
Everything lives on ONE website: shop, therapy, blog, Journal Hub, accounts and admin. No Shopify.

## 2. Tech stack (already started, keep it)

- web/: Angular (standalone components, signals, lazy-loaded routes), SCSS. Installable web app (PWA): manifest, icons, service worker, add-to-home-screen
- api/: NestJS + TypeORM + PostgreSQL, JWT auth
- Docker: docker-compose.yml runs db + api + web. Must stay deployable on any host. First target: Render (write a step-by-step guide); also a VPS guide
- Add server-side rendering for the public pages (ng add @angular/ssr) for SEO, only after the app builds and works
- Payments: Razorpay (India, INR, amounts in paise). Email: Brevo via env vars (keep the email code provider-neutral behind one service)
- Analytics: privacy-friendly and cookie-free (Plausible or Umami, configured by env var, off if not set). No cookie banner needed unless cookies are added
- Google sign-in via OAuth (client id/secret in .env)

## 3. Design rules (match the existing Figma: https://www.figma.com/design/T18wU0caN0fxXTbTv5sDsW/WebsiteUI)

- Colours: navy #003366, peach #F8EDE4, cream #F3E9E3, rose #E9CFC4, sand #F3CFA0, sage #D8D5B0. Fonts: Playfair Display (headings, bold), Poppins (body)
- Calm, warm, rounded, lots of white space. Big wordmark PANIQUILL in the footer
- Photos live in web/public/images. Owner supplies real photos. Where none exist yet, use the placeholder blocks (.img-ph) or simple original SVG illustrations in the brand colours (soft waves, leaves, shapes). Never invent photos, reviews, testimonials, ratings, statistics or therapists

## 4. RESPONSIVE, BUTTONS AND NAVIGATION: every screen, no exceptions

- Mobile-first. Must look right and be fully usable at 360px, 390px, 768px, 1024px, 1440px and 1920px wide, in portrait and landscape
- No horizontal scrolling at any width. Tap targets at least 44px. Body text at least 16px. Forms use proper input types and autocomplete
- Navigation collapses into a menu on small screens; grids go 4 → 2 → 1 columns; tables (admin) scroll inside their own container or become cards
- Images and videos scale, never overflow. Use modern formats and lazy loading
- Accessibility: keyboard usable, visible focus, labels on every field, alt text, sufficient colour contrast
- BUTTON AND NAVIGATION AUDIT (mandatory each milestone): every button, link, menu item, tab and card must go somewhere real or do something real. No dead links, no "#" links, no buttons that do nothing. Every button has hover, focus, active, disabled and loading states. Every page has a clear way back and a working header/footer menu. Logged-in vs logged-out menus differ correctly; account, Hub and admin links appear only for people allowed to see them. Unknown URLs show the 404 page. After login, return the user to the page they came from. Keep a checklist in docs/nav-audit.md listing every route and every button and whether it was tested
- For each page, actually check it at those widths (use Playwright screenshots) and fix problems before calling it done

## 5. Pages and screens (build ALL of these)

Public: Home, Shop, Product (journal, care box, bundle), Cart, Checkout (address, gift options, then payment, then order confirmation), Therapy, Therapist profile, Book a session,
About, Blog list, Blog article, Contact (4 paths: general, therapy, orders, collaboration), Collaboration form (multi-step), FAQ, Shipping and Returns, Privacy and Terms, Login/Sign up, Forgot/reset password, 404.
Account: My orders (with invoice download and tracking), My profile, My plan (trial days left, upgrade, cancel), My sessions (therapy bookings), My data (export, delete account).
Journal Hub (logged in): hub home, Anxiety Meter Test, Sample Journal Pages, Reflection Prompts, Mood Mirror, Companion chat, My progress.
Therapist area (therapist role): my profile, weekly availability, my bookings, mark session done.
Admin: dashboard stats, orders (status change, shipping and tracking details, invoices, refunds), products (create, edit, stock, price, images, discount), discount codes, users and plans,
blog posts (write and publish), therapist profiles and therapist accounts, bookings, reviews (approve/reject), contact and collaboration messages, newsletter list, content approval (Hub prompts), staff roles, settings.

## 5a. Content management (therapists and blog run from the admin portal)

The owner must be able to add and edit therapists and blog posts herself, with no code changes. Public Therapy, Therapist profile, Blog list and Blog article pages read from the API, never from hard-coded data.

- Therapist (table): name, slug, photo, credentials, years of experience, expertise tags, languages, session mode (video), session fee (paise), short bio, full bio, active on/off, display order. Owner supplies real details; never invent therapists. Until real ones exist, Therapy shows the "how matching works" steps and a "therapists are being added soon" note
- Blog post (table): title, slug, category, cover image, excerpt, body, status (draft/published), publish date, read time (computed), optional SEO title and description. Public API returns published only. Category filter driven by the database
- Admin screens for both: list, add, edit, delete (with confirm), switch active/published, reorder therapists. Clear labels, friendly messages on every save or error
- Blog body editor: simple rich-text or markdown (headings, bold, italic, lists, links, images). Always sanitise saved content
- Image upload (therapist photos, blog covers, product images): admin only, JPG/PNG/WebP, size limit (for example 5 MB), randomised file names, server-side resize/compress, required alt text. Store in a Docker volume or S3-compatible bucket configurable by env vars so files survive redeploys
- Build Therapy and Blog on the API from the start (milestone 2), not as static pages

## 5b. Site-wide chat bubble (bottom corner, every page)

- A floating chat button sits in the bottom-right corner of every public, account and Hub page (bottom-left on RTL not needed). It must never cover important buttons, the cart or the mobile bottom bar (offset it above the Hub tab bar on phones), has a 44px+ tap target, an accessible label, keyboard support and a close button
- Opens a chat panel (full-screen sheet on phones, small window on desktop)
- Logged-in user with Hub access (trial or paid): the panel is the Paniquill Companion (section 8)
- Visitors, logged-out users and expired-trial users: NO AI call. The panel shows a friendly welcome, quick links (Shop, Shipping and Returns, FAQ, Contact, Therapy) and a "Create a free account to chat with the Paniquill Companion" or "Upgrade" button. This avoids AI cost and safety risk for anonymous users
- The bubble is hidden on admin pages and during checkout payment steps
- The crisis safety flow (section 8) applies wherever the companion runs
- ASK the owner later if she wants a public FAQ bot for visitors; do not build it without asking

## 6. Business rules

- Prices (INR, tax-inclusive display, owner is NOT GST registered yet so no GST on invoices; add a GST on/off switch and GSTIN field in admin Settings for later): Anxiety Management Journal Rs 2,500; Care in a Box Rs 499; bundle price ASK (placeholder Rs 2,999). No discount unless admin sets one or a discount code is used. Prices are always computed on the server
- Payment: online only via Razorpay (UPI, cards, netbanking, wallets). NO cash on delivery
- Shipping: free across India. Ship to India only at launch, but build country selection into addresses/settings so more countries can be enabled later
- Gifting on Care in a Box: optional gift message, separate recipient address, and "hide prices on the invoice/packing slip" option
- Returns: only for damaged or wrong items, within 7 days of delivery, with a photo; refund or replacement decided by admin. Write this on the Shipping and Returns page (placeholder text; a lawyer must review)
- Paid orders: Razorpay checkout, verify signature server side, webhook marks orders paid, decrement stock, send confirmation email. Order status flow: pending, paid, shipped, cancelled (plus refunded). Invoice PDF with order number, tracking number and courier link on My orders
- Discount codes: admin creates codes (percent or fixed, expiry, usage limit, minimum order); the server validates and applies them
- Verified-buyer reviews: only users with a paid, delivered order can review; admin approves before showing. Never show fake or seeded reviews
- Newsletter: signup in footer and blog, double opt-in, one-click unsubscribe, stored in a table for admin export
- Accounts: 18+ only (confirmation at signup, also for Google sign-in). Sign-in: email + password and Google. Every user has their own account. New accounts get a 7-day FREE trial of Journal Hub
- Journal Hub plan: after the trial, Hub tools need an active paid plan: a MONTHLY and a YEARLY plan (Razorpay subscriptions or renewals; ASK plan names and prices). Show days left; expired users see an upgrade page, never a crash. Cancel anytime: access continues until the period ends, no refund (admin may refund special cases)
- Roles: user, therapist, admin (owner, full access), and limited staff roles (for example orders-only, content-only, support-only) with permissions checked on the server. Only the owner can manage staff

## 6a. Therapy booking (separate milestone after the core site works)

- Therapists have their own login and role. They set weekly availability and time zone (IST) and see their bookings; admin can manage everything
- User picks a therapist, sees open slots, pays in-app through Razorpay, and gets a confirmation email with a video meeting link (therapist pastes their Google Meet/Zoom link per session or a standing link; do not integrate calendar APIs unless the owner asks)
- Money flows to the owner's Razorpay account; the owner pays therapists herself. Record each booking's amount and status so admin can settle payouts (a simple payout report). Do not build Razorpay Route splits unless asked
- Cancellation: free up to 24 hours before the session with automatic refund; after that no refund; admin can override. Reschedule allowed once. Reminder emails 24 hours and 1 hour before
- Privacy: bookings show only session time, therapist and status. No clinical notes or chat content are stored on the site. Therapists see only their own bookings
- Free 15-minute discovery call: every therapist profile shows a slot calendar (dates and times in IST, from the therapist's real availability) and a "Free 15-minute discovery call" card. The call is a booking type with no payment, needs login, can be cancelled free up to 24 hours before, and sends the same reminder emails. A user may book one discovery call per therapist. Full paid sessions use the same calendar. Figma: "New / Therapist profile" and "New / Book a session"
- Sample values used in the Figma designs only (owner will replace): journal Rs 2,500; plans Rs 199 per month and Rs 1,999 per year; therapist fee Rs 1,200 for 50 minutes; helpline 1800-000-0000 is NOT real. Never ship these; ASK the owner for the real values
- Admin sees bookings, statuses and payout totals. Email alerts for new bookings and cancellations
- ASK the owner for therapist agreements, fees and commission before launch; legal review needed

## 7. Journal Hub tools

- Anxiety Meter: GAD-7 (7 questions, 0-3 each). Score computed in plain code: 0-4 minimal, 5-9 mild, 10-14 moderate, 15-21 severe. The AI may only write a warm explanation afterwards. Always show: "This is a self-check, not a diagnosis." Moderate/severe results point to the Therapy page. Show a helpline (ASK the owner to confirm the current India helpline number; do not guess)
- Sample Journal Pages: swipe/flip gallery of real pages from the journal (owner supplies photos), a try-a-prompt box, the three monthly themes (Mindfulness Techniques; Deepening Connection to the Present Moment; Finding Peace Through Acceptance and Surrender), buy button
- Reflection Prompts: daily prompt by category, new prompt, private writing box with timer, save to the user's account, "save as image"
- Mood Mirror: pick a mood, intensity 1-5, optional note; last-7-days chart; suggests a matching prompt
- Reminders: optional daily EMAIL (Brevo) at the time the user chooses; one-click unsubscribe. No web push at launch

### 7a. Journal Hub decisions and interactivity

- Navigation: Hub home is a screen of large tool cards (Anxiety Meter, Sample Journal Pages, Reflection Prompts, Mood Mirror, Companion chat, My progress). On phones add a bottom tab bar. Every tool page has a clear Back to Hub link and shows trial days left
- Anxiety Meter flow: intro (what it is, about 2 minutes, private), one question per screen with a progress bar and big tap-friendly answer buttons (Not at all / Several days / More than half the days / Nearly every day, scored 0-3), back button, then a result screen: score out of 21, level name, a simple gauge, a warm plain-language explanation (AI-written, but score and level come only from code), suggested next steps (matching Reflection Prompt, Mood Mirror, Therapy page for moderate/severe), "This is a self-check, not a diagnosis.", and the helpline (ASK to confirm). Keep the tone calm, never alarming
- Results are saved privately per user (encrypted, section 9) and shown as a "My progress" chart over time; the user can delete any result. Admins never see them
- Every Hub tool must feel interactive: smooth transitions, instant feedback, saved state, keyboard and touch friendly, same responsive rules as section 4
- Language: English only at launch; structure all Hub text so other languages can be added later
- Content: Claude Code DRAFTS the reflection prompts (by category), mood list and sample-page text in a warm voice matching the brand. All drafted content is stored as "draft" and needs the owner's approval in admin before it goes live. Tell the owner that a licensed therapist should review the prompts. Sample journal photos come from the owner

## 8. The AI companion ("Paniquill Companion")

- Named "Paniquill Companion". It always says it is an AI
- Do NOT train a model. Use an LLM API (Anthropic Claude API by default) called ONLY from the backend; the API key lives in an environment variable, never in the browser or the repo
- A written system prompt: warm, non-judgmental, short replies, never diagnoses, never gives medical or medication advice, never claims to be a therapist or a human, gently suggests the Therapy page when appropriate
- Personal memory per user: store that user's own mood check-ins, prompt answers and short chat summaries, and feed only the relevant recent items into each chat. Users can view and delete their memory. Kept until the user deletes it or deletes their account
- Emotion understanding ("learning" from the user without training a model): for each chat message, journal entry and mood check-in, have the LLM return a small structured result (main emotion, intensity 1-5, sentiment positive/neutral/negative, topics such as work, sleep, family). Store only these labels, encrypted and private to the user, never shown to admins. Use them to (a) adapt tone and pacing, (b) show gentle trends in Mood Mirror/My progress, (c) pick a matching Reflection Prompt, (d) remember what helped before. The crisis check is separate and always runs first. Do not describe this to users as diagnosis or prediction
- SAFETY FIRST: detect self-harm or crisis language (keywords plus model classification). On a hit, stop the normal flow, respond with care, and show helplines and "contact someone you trust now". Log that a safety event happened WITHOUT storing the message text for staff. Never roleplay harm, never encourage it
- Limits: 30 messages per user per day (admin can change in Settings), per-user rate limits, and a monthly spending cap (ASK the owner for the amount; admin can change it). Friendly message when reached. Chat only for users with Hub access
- Write a test set of at least 40 sample conversations (including 10 crisis ones) and report results. A licensed therapist should review the prompt before launch (tell the owner)
- The companion is reached from the Hub and from the corner chat bubble (section 5b)

## 9. Privacy and security (non-negotiable)

- Journal entries, moods, meter results, chat text, emotion labels and memory are private to the user. Encrypt them at rest in the application layer. NO admin endpoint may return them; admins see only counts and plan status
- Passwords hashed (bcrypt), JWT with expiry, rate limits on login/signup/contact/chat/booking, input validation everywhere, Helmet, strict CORS, no secrets in git (.env ignored, .env.example kept current). Admin and therapist accounts should support stronger protection (long passwords, login rate limits; add 2-step verification if feasible)
- Account page: export my data, delete my account and all data (DPDP Act 2023 style rights). Consent checkbox at signup; privacy policy and terms are placeholders the owner must get reviewed by a lawyer
- Automatic daily database backups in the deployment guide, plus a restore test
- Move from TypeORM synchronize to real migrations before any real customer data

## 10. How to work (important)

Build the WHOLE site, but in milestones. After each milestone: run the builds, run the app, test it, run the button and navigation audit (section 4), check responsive widths, fix problems, update README, make a git commit, then report in plain language.

1. Get everything that exists building and running; fix all errors
2. Responsive pass on every existing page; add the missing public and account pages; build Therapy, Therapist profile, Blog list and Blog article on the API (section 5a); add the corner chat bubble shell (section 5b); navigation audit
3. Checkout with gift options, Razorpay payments, discount codes, order emails (Brevo), invoices and tracking, paid plans (monthly and yearly) and the trial gate; Google sign-in
4. Journal Hub tools (Anxiety Meter, Sample Pages, Prompts, Mood Mirror, My progress), reminders by email; drafted content with admin approval
5. AI companion with memory, emotion labels and safety; wire it into the chat bubble
6. Full admin (products, blog, therapists, users, orders, reviews, newsletter, staff roles, settings, admin email alerts) and the image upload described in section 5a
7. Therapy booking (section 6a): therapist role and area, availability, booking, payments, reminders, refunds, payout report
8. PWA, SSR/SEO, cookie-free analytics, performance, accessibility audit, security review, migrations, backups, deployment guide (Render first, then Docker on a VPS)

Rules: never invent facts or data; ask (ASK) instead of guessing business details; don't add features not listed here without asking; keep changes small and
explain them; if something cannot be tested (for example live payments), say so clearly and explain how the owner can test it.

## 11. Things the owner must decide or supply (ASK when you reach them)

Bundle price; Hub monthly and yearly plan names and prices; contact email and phone; Brevo account and sender address; domain; India helpline number; monthly AI spending cap amount; companion prompt review by a licensed therapist;
therapist details, fees, commission and agreements; real photos and sample journal pages; Razorpay keys and Google sign-in keys (put in .env only); analytics choice (Plausible or Umami); GSTIN if she registers later;
lawyer review of Privacy, Terms, Shipping and Returns; whether she wants a public FAQ chat for visitors.
