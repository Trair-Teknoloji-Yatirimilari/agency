# Deploying MAISON NOIR to mektumu.com

Server: `91.98.164.2` (Ubuntu 24.04) — Nginx, PostgreSQL 16, PM2, Node already installed.

> ⚠️ **Careful:** this is a production box with other live projects. `mektumu.com`
> currently serves **parstech**. We back up its Nginx config before changing
> anything and we do **not** touch the other sites' configs or databases.

---

## PART 0 — Assemble the repo locally (your Mac)

Put the files Claude generated into this layout:

```
agency/
├── frontend/  →  maison-noir.html, apply.html, admin.html
├── backend/   →  server.js, package.json, ecosystem.config.js, .env.example
├── deploy/    →  nginx-mektumu.conf
├── DEPLOY.md, README.md, .gitignore
```

From a terminal in the folder where the files are:

```bash
mkdir -p agency/frontend agency/backend agency/deploy
mv maison-noir.html apply.html admin.html agency/frontend/
mv mektumu/backend/* agency/backend/
mv mektumu/deploy/* agency/deploy/
mv mektumu/DEPLOY.md mektumu/README.md mektumu/.gitignore agency/
cd agency
```

---

## PART 1 — Push to GitHub

```bash
git init
git branch -M main
git add .
git commit -m "MAISON NOIR agency site: frontend + Node/PG API + deploy config"
git remote add origin https://github.com/Trair-Teknoloji-Yatirimilari/agency.git
git push -u origin main
```

If the remote already has commits and push is rejected:

```bash
git pull origin main --rebase --allow-unrelated-histories
git push -u origin main
```

---

## PART 2 — Server: create the database

```bash
ssh root@91.98.164.2

# create DB user + database (pick a strong password)
sudo -u postgres psql -c "CREATE USER mektumu WITH PASSWORD 'STRONG_DB_PASSWORD';"
sudo -u postgres psql -c "CREATE DATABASE mektumu OWNER mektumu;"
```

---

## PART 3 — Server: get the code + start the API

```bash
# put the site under /var/www/mektumu
mkdir -p /var/www/mektumu
git clone https://github.com/Trair-Teknoloji-Yatirimilari/agency.git /var/www/mektumu

# backend
cd /var/www/mektumu/backend
npm install
cp .env.example .env
nano .env          # fill: PGPASSWORD (same as above), ADMIN_PASSWORD, JWT_SECRET
                   # generate a secret:  openssl rand -hex 32
                   # keep PORT=5010 (or another free port in 5001-5999)

# start under PM2
pm2 start ecosystem.config.js
pm2 save

# verify it's up (should print {"ok":true})
curl http://127.0.0.1:5010/api/health
```

If `curl` fails, check logs: `pm2 logs mektumu-api --lines 40`

---

## PART 4 — Nginx

```bash
# 1) Back up the existing mektumu.com (parstech) config, if any:
ls /etc/nginx/sites-available/ | grep -i mektumu
cp /etc/nginx/sites-available/mektumu.com /root/mektumu.com.nginx.bak 2>/dev/null || true

# 2) Install the new config:
cp /var/www/mektumu/deploy/nginx-mektumu.conf /etc/nginx/sites-available/mektumu.com
ln -sf /etc/nginx/sites-available/mektumu.com /etc/nginx/sites-enabled/mektumu.com

# 3) Test + reload:
nginx -t
systemctl reload nginx
```

> The old **parstech** files are untouched on disk — only the domain now points to
> the new site. To keep parstech alive, move it to a subdomain later.

---

## PART 5 — SSL + Cloudflare

- **DNS:** In Cloudflare, make sure `mektumu.com` (and `www`) A records point to
  `91.98.164.2` (proxied / orange cloud). SSL mode: **Full**.
- **Origin cert:** The Nginx config expects a Let's Encrypt cert at
  `/etc/letsencrypt/live/mektumu.com/`. If it already exists (from parstech), you're
  done. If not:

```bash
apt-get install -y certbot python3-certbot-nginx
certbot --nginx -d mektumu.com -d www.mektumu.com
```

(If you prefer, use a **Cloudflare Origin Certificate** instead and point
`ssl_certificate` / `ssl_certificate_key` in the config at those files.)

---

## PART 6 — Test

- Visit `https://mektumu.com` → landing page loads, board of models shows.
- `https://mektumu.com/apply.html` → submit a test application (add a portrait photo).
- `https://mektumu.com/admin.html` → log in with your `ADMIN_PASSWORD` → the test
  application appears under **Applications**. Add a model → it shows on the site.

---

## PART 7 — Updating the site later

```bash
cd /var/www/mektumu
git pull
cd backend && npm install        # only if dependencies changed
pm2 restart mektumu-api
# static frontend changes are live immediately (no restart needed)
```

---

## Optional next steps

- **Email on new application:** add `nodemailer` in `server.js` (there's a hook
  comment in the `POST /api/applications` route) to email yourself each submission.
- **KVKK / privacy page + cookie consent** (legally needed — collecting personal
  data & photos, including possibly minors).
- **Client "book a model" inquiry form**, model detail pages, SEO meta + favicon.
