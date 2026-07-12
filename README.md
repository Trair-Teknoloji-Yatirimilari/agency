# MAISON NOIR — Model & Talent Agency (mektumu.com)

A cinematic modeling-agency website with a scouting application flow and a studio
dashboard. Static frontend + Node/Express API + PostgreSQL.

## Structure

```
agency/
├── frontend/              # static site (served by Nginx)
│   ├── maison-noir.html   # landing page (site root)
│   ├── apply.html         # scouting application form (photo upload)
│   └── admin.html         # studio dashboard (applications + models + settings)
├── backend/               # Node + Express + PostgreSQL API
│   ├── server.js
│   ├── package.json
│   ├── ecosystem.config.js
│   └── .env.example
├── deploy/
│   └── nginx-mektumu.conf
├── DEPLOY.md              # step-by-step server setup
└── README.md
```

## How it works

- The frontend calls `/api/*`. When the API is reachable, data (applications,
  models, settings) lives in PostgreSQL. If the API is unreachable (e.g. opening
  the HTML directly as a file), it falls back to browser localStorage so the demo
  still works offline.
- The dashboard (`admin.html`) logs in against the API using the password set in
  `backend/.env` (`ADMIN_PASSWORD`). Offline demo password: `studio`.

## Quick start (local)

```bash
cd backend
npm install
cp .env.example .env      # then edit values
npm start                 # API on http://localhost:5010
```

Serve the frontend with any static server (or open the HTML files directly for
the offline demo).

## Deploy

See **DEPLOY.md** for full server setup (PostgreSQL, PM2, Nginx, Cloudflare).

## Notes / TODO

- Language: TR / EN toggle on the public pages.
- Still to add for production: KVKK/privacy page + cookie consent, client
  "book a model" inquiry form, model detail pages, email notifications on new
  applications, SEO meta + favicon.
- Brand name is a placeholder ("MAISON NOIR") pending final decision.
