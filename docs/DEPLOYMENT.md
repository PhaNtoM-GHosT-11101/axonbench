# Public Deployment & Monetization Guide

AxonBench is compiled into a **single native Rust binary** containing both the API server + SQLite WAL database and the embedded React frontend. Because it runs an authoritative backend (`POST /api/runs`, `POST /api/daily/submit`, `POST /api/community/poll`, `/ws/pulse`, and SQLite storage), host it as a container/process (rather than static GitHub Pages).

---

## 1. Fast Public Cloud Deployment Options

Any container or Linux host with persistent storage works out of the box using the included [`Dockerfile`](../Dockerfile):

- **Fly.io** (`fly launch` with a 1 GB persistent volume mounted at `/data`)
- **Railway / Render** (deploy directly from the public GitHub repo `PhaNtoM-GHosT-11101/axonbench` using `Dockerfile` + persistent disk at `/data`)
- **Docker VPS** (`docker compose up -d --build` behind Caddy or Cloudflare Tunnel for automatic HTTPS)

### Required Production Environment Variables
```env
HOST=0.0.0.0
PORT=8080
DATABASE_PATH=/data/axonbench.db
APP_SECRET=replace-with-random-64-hex-chars
SEED_DEMO=1
```

---

## 2. Enabling Google AdSense (Zero Recompile Required)

AxonBench includes policy-safe, zero-CLS ad placements (`Home`, `Post-Run Result Scorecard`, and `Global Standings`) that automatically stay hidden during active distraction-free Focus Mode gameplay.

Built-in compliance routes are already included:
- `/privacy` — Privacy Policy (disclosing session storage & Google AdSense cookies)
- `/terms` — Terms of Service
- `/advertise` — Ad placement overview
- `/ads.txt` — Dynamically served authorized sellers file
- `/robots.txt` — Crawler index policy

### Steps to Go Live with AdSense
1. Deploy AxonBench to your custom public domain with HTTPS.
2. Open Google AdSense → **Sites → Add site** and enter your domain.
3. Paste your Publisher ID & Slot IDs as environment variables and restart the server:
   ```env
   ADS_ENABLED=1
   ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX
   ADSENSE_SLOT_HOME=1234567890
   ADSENSE_SLOT_RESULT=2345678901
   ADSENSE_SLOT_BOARD=3456789012
   CONTACT_EMAIL=your-email@example.com
   ```
4. Verify `https://your-domain.com/ads.txt` immediately outputs your `google.com, pub-..., DIRECT, f08c47fec0942fa0` record.

---

## 3. Direct Sponsorships (Optional Alternative)

Before or alongside AdSense, you can display a clean native sponsor card across all ad placements via environment variables:
```env
SPONSOR_NAME=Your Brand Name
SPONSOR_TAGLINE=Short 1-line sponsor description
SPONSOR_URL=https://sponsor.example.com
```
