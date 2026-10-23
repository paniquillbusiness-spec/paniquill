# Project status (handoff note for whoever builds next)

Read CLAUDE.md (the master brief) and README.md first. Rules in CLAUDE.md still apply: never invent facts, ASK for business decisions, check every page at 360/390/768/1024/1440/1920px, update README and docs/nav-audit.md, commit after each milestone.

## Done (milestones 1-9)
Public site, shop, checkout with Razorpay, therapy booking and therapist portal, blog, Journal Hub tools, AI companion with safety layer, admin area, account page (profile, export, delete), server-side rendering, PWA, sitemap/robots, migrations, backups, deployment guides (docs/deploy-render.md, deploy-vps.md), security review (docs/security-review.md), shop-order refunds, new-order admin email, newsletter admin + CSV.
Stack is Angular 20 (SSR) + NestJS 11 + PostgreSQL.

## Running locally
Database: docker container pq-db on port 5432 (password paniquill). API: cd api, npm run start:dev (needs api/.env, which exists and is git-ignored). Web: cd web, npm start, then http://localhost:4200. Admin login is ADMIN_EMAIL / ADMIN_PASSWORD from .env.

## Not built yet (ask the owner before starting)
- Customer reviews (verified buyers only, admin approval, only real reviews are ever shown). Needs the owner's rules.
- Staff roles beyond admin; approval screen for Hub prompts; gift options on Care in a Box; choosing shipping countries; 2-step verification for admin; admin audit log.
- Contact page FAQ final answers.

## Owner decisions / placeholders still open
Plan names, prices, periods; bundle price (placeholder Rs 2,999); contact email and phone (web/src/app/site.ts); helpline numbers (blank on purpose, owner must confirm); real therapists, photos and About-page team text; domain; Razorpay, Brevo, Google and Anthropic keys (put in .env only); lawyer review of privacy/terms; licensed therapist review of the companion prompt; save DATA_ENCRYPTION_KEY somewhere safe.

## Not testable without the owner's accounts
Live Razorpay payments and refunds (use test mode first), real emails, Google sign-in, real Claude API replies, Docker/Render deployment (guides are written but untested).
