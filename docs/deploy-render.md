# Put Paniquill on the internet with Render (easiest)

Render runs the website, the API and the database for you. You do not manage a server.
(I could not test this on a live Render account from here. If a screen looks different, tell me what you see.)

## Before you start
- A GitHub account, with this project uploaded as a **private** repository.
- A Render account (render.com). Render charges monthly for the website, the API and the database; check their current prices on their pricing page. The free level sleeps and is not suitable for a real shop.
- Your domain name (you can add it later; Render gives a free `.onrender.com` address first).

## Steps
1. In Render choose **New > Blueprint**, pick your repository. Render reads `render.yaml` and proposes 3 things: database, private API, public website.
2. It asks for the values marked "sync: false". Fill in:
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 12 characters, not a word you use elsewhere). This becomes your admin login.
   - `PUBLIC_URL`, `API_PUBLIC_URL`, `SITE_URL`, `CORS_ORIGIN`: all the same, your site address, for example `https://paniquill-web.onrender.com` (change to your domain later).
   - `ALLOWED_HOSTS` (website service): your site's host name(s) without https, for example `paniquill-web.onrender.com`. Add your own domain when you connect it.
   - The rest (Razorpay, Brevo, Google, Anthropic keys, seller name/address/GSTIN) can stay empty for now. The site works without them; those features simply stay off.
3. Click **Apply**. The first build takes several minutes. When both services say **Live**, open the website address.
4. Log in at `/login` with your admin email and password. Go to /admin and check Settings.

## Very important: save your encryption key
Render creates `DATA_ENCRYPTION_KEY` once. Open the API service > Environment, copy that value and keep it in a password manager. If it is ever lost, private journal data (including in backups) cannot be read again.

## Connect your domain
Website service > Settings > Custom Domains > add your domain, follow Render's DNS instructions. Then update `PUBLIC_URL`, `API_PUBLIC_URL`, `SITE_URL`, `CORS_ORIGIN` and `ALLOWED_HOSTS` to the new address and redeploy.

## Switch on payments, email and the rest (when you have the accounts)
Add the keys in the API service > Environment (never in GitHub):
- Razorpay: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. In Razorpay's dashboard add the webhook `https://YOUR-SITE/api/payments/webhook`. Test with Razorpay **test mode** first: place an order, pay with a test card, check it shows **paid**, then refund a test booking.
- Email: `BREVO_API_KEY`, `MAIL_FROM_EMAIL` (a sender verified in Brevo).
- Google sign-in: `GOOGLE_CLIENT_ID` (add your site as an allowed origin in Google Cloud).
- Companion chat: `ANTHROPIC_API_KEY`.
- Visitor counting: website service `ANALYTICS_PROVIDER` and `ANALYTICS_ID`.

## Backups
The database plan you pick may include automatic backups; check the plan. Also follow `docs/backups.md` for your own copies.

## Updating the site later
Push changes to GitHub; Render rebuilds. New table changes are applied automatically at start-up (migrations).

## Photos
Uploaded photos live on the API's disk (1 GB in `render.yaml`; a disk needs a paid service). Back them up with `docs/backups.md` too.
