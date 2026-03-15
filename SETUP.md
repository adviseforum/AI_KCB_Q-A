# Companion Platform — IONOS VPS Deployment Guide

## Requirements
- IONOS VPS or Cloud Server (Ubuntu 20.04+)
- Node.js 18+ installed on your server
- A PostgreSQL database (use IONOS Managed Database or install PostgreSQL on your VPS)

---

## Step 1 — Upload Files to Your Server

Use SFTP (FileZilla, Cyberduck, or `scp`) to upload this entire folder to your server.
Suggested path: `/var/www/companion-platform/`

```bash
scp -r companion-platform/ root@YOUR_SERVER_IP:/var/www/
```

---

## Step 2 — Install Dependencies

SSH into your server and run:

```bash
cd /var/www/companion-platform
npm install --omit=dev
```

---

## Step 3 — Create Your .env File

```bash
cp .env.example .env
nano .env
```

Fill in:
- `DATABASE_URL` — your PostgreSQL connection string from IONOS
- `SESSION_SECRET` — any long random string (32+ characters)
- `PORT` — the port your IONOS server exposes (often 3000 or 8080)
- `AI_INTEGRATIONS_OPENAI_API_KEY` — your OpenAI API key
- `AI_INTEGRATIONS_OPENAI_BASE_URL` — https://api.openai.com/v1

---

## Step 4 — Set Up the Database

Run this once to create all database tables:

```bash
export $(grep -v '^#' .env | xargs)
node -e "
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
pool.query(\`
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'learner',
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS subjects (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS pdfs (
    id SERIAL PRIMARY KEY,
    subject_id INTEGER REFERENCES subjects(id) ON DELETE CASCADE,
    filename TEXT NOT NULL,
    original_name TEXT NOT NULL,
    uploaded_at TIMESTAMPTZ DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS qa_entries (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    subject_id INTEGER,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    sources TEXT,
    marks INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );
\`).then(() => { console.log('Tables created'); pool.end(); }).catch(e => { console.error(e); pool.end(); });
"
```

Then create the default admin account:

```bash
curl -X POST http://localhost:$PORT/api/admin/setup
```

Default login: **admin@platform.com** / **admin123**
*(Change this password immediately after first login)*

---

## Step 5 — Start the Server

### Option A — Simple (for testing)
```bash
bash start.sh
```

### Option B — PM2 (recommended for production, keeps app running after reboots)
```bash
npm install -g pm2
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup   # follow the printed command to enable autostart
```

---

## Step 6 — Connect Your Domain (IONOS)

1. In your IONOS control panel, go to **Domains & SSL**
2. Select your domain → **DNS** settings
3. Add an **A record** pointing to your server's IP address:
   - Type: `A`
   - Host: `@` (or `www`)
   - Value: `YOUR_SERVER_IP`
   - TTL: 3600
4. Also add a **CNAME** for www:
   - Type: `CNAME`
   - Host: `www`
   - Value: `yourdomain.com`

DNS changes take 15 minutes to 2 hours to propagate.

---

## Step 7 — Set Up HTTPS (Free SSL with Nginx + Certbot)

```bash
# Install Nginx
sudo apt install nginx certbot python3-certbot-nginx -y

# Create Nginx config
sudo nano /etc/nginx/sites-available/companion

# Paste this (replace yourdomain.com and PORT):
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}

# Enable and get SSL certificate
sudo ln -s /etc/nginx/sites-available/companion /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

---

## File Structure Reference

```
companion-platform/
├── server/
│   └── index.cjs       ← Compiled API server (all-in-one bundle)
├── public/             ← Built frontend (HTML, CSS, JS)
│   ├── index.html
│   └── assets/
├── uploads/            ← PDF uploads are stored here (keep this folder!)
├── package.json        ← Production dependencies only
├── ecosystem.config.cjs← PM2 configuration
├── .env.example        ← Copy to .env and fill in your values
├── start.sh            ← Simple start script
└── SETUP.md            ← This file
```

## Support

- Admin panel: `https://yourdomain.com/admin`
- Default admin: `admin@platform.com` / `admin123`
- Change admin password in Admin → Users tab
