# Paniquill website (phase 1)

Angular front end + NestJS API + PostgreSQL, all in one project, packaged with Docker so it can run on almost any host.

> **Status (Milestone 1 done):** both the website and the API build with no errors and run together against a real PostgreSQL database. Tested: signup, login, 7-day trial, hub access, admin-only pages, server-side order pricing, validation. Not yet tested: Docker (no Docker in the build workspace; run `docker compose up --build` on your laptop). The look is still the first draft; Milestone 2 rebuilds it to match Figma.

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

Open http://localhost:8080 and log in at /login with `ADMIN_EMAIL` / `ADMIN_PASSWORD` to reach /admin.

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

- **Anywhere with Docker** (a VPS, Render, Railway, Fly.io, AWS): use `docker-compose.yml`, or deploy `api/` and `web/` as two services plus a managed PostgreSQL database.
- The API needs: `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (see `api/.env.example`).
- If the web and API are on different addresses, change the `proxy_pass` line in `web/nginx.conf` to your API's URL (or put both behind one domain).
- Set `DB_SYNC=true` for the first deploy only, to create tables, then switch to migrations before real customer data.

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
