# Put Paniquill on your own server (VPS) with Docker

Good when you want full control. You look after updates, backups and security, so Render (docs/deploy-render.md) is easier to start with.
(Docker was not available in the build workspace, so this exact set-up has not been run end to end. Follow it on a fresh server and tell me about anything that fails.)

## What you need
A small Linux server (Ubuntu 22.04 or newer), a domain pointing to its IP address, and a login with `sudo`.

## 1. Prepare the server
```bash
sudo apt update && sudo apt -y upgrade
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER      # log out and back in afterwards
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
```

## 2. Get the code and settings
```bash
git clone <your private repo address> /opt/paniquill && cd /opt/paniquill
cp .env.example .env && nano .env
```
Fill in at least: `POSTGRES_PASSWORD`, `JWT_SECRET`, `DATA_ENCRYPTION_KEY`, `SSR_SECRET` (each a long random string: `openssl rand -base64 36`), `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ characters), `PUBLIC_URL=https://yourdomain.com`, `API_PUBLIC_URL` (same), `CORS_ORIGIN` (same), `ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com`, and `DB_SYNC=false`.
Copy `DATA_ENCRYPTION_KEY` into a password manager now.

## 3. Start it
```bash
docker compose up -d --build
docker compose logs -f api         # look for "Nest application successfully started"; Ctrl+C to leave
```
The website is now on port 8080 of the server.

## 4. HTTPS with Caddy (free certificates, automatic)
```bash
sudo apt -y install caddy
sudo tee /etc/caddy/Caddyfile <<'CADDY'
yourdomain.com, www.yourdomain.com {
    reverse_proxy localhost:8080
}
CADDY
sudo systemctl reload caddy
```
Set `TRUST_PROXY=2` in `.env` (visitor, Caddy, web server) and run `docker compose up -d`. Then open https://yourdomain.com.

## 5. Nightly backups
```bash
crontab -e
# add this line:
0 2 * * * cd /opt/paniquill && scripts/backup.sh >> backups/backup.log 2>&1
```
Copy the `backups` folder off the server regularly (another machine or cloud storage). See docs/backups.md.

## 6. Updating
```bash
cd /opt/paniquill && git pull && docker compose up -d --build
```
Table changes apply automatically at start-up.

## Payments, email, Google, companion
Same keys as in docs/deploy-render.md ("Switch on payments..."), put in `.env`, then `docker compose up -d`.
Razorpay webhook address: `https://yourdomain.com/api/payments/webhook`.
