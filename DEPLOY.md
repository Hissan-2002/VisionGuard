# Cloud Deployment Guide

This app runs fully in the cloud. Open the Vercel URL from any device with a webcam — face recognition, registration, and attendance all work in the browser.

## Architecture

```
Browser (any device)          Vercel (Next.js frontend)
  ├── webcam via getUserMedia       └── NEXT_PUBLIC_API_URL
  └── sends frames to API ──────────────► Render (Python API + dlib)
                                              └── persistent disk (/data)
```

## Prerequisites

- [GitHub](https://github.com) account
- [Render](https://render.com) account (backend, ~$7/mo starter + $0.25/GB disk)
- [Vercel](https://vercel.com) account (frontend, free)

---

## Step 1: Push to GitHub

```bash
cd attendance-main
git init
git add .
git commit -m "Face attendance system — cloud-ready"
```

Create a new repo on GitHub, then:

```bash
git remote add origin https://github.com/YOUR_USERNAME/attendance.git
git branch -M main
git push -u origin main
```

---

## Step 2: Deploy Backend on Render

1. Go to [dashboard.render.com](https://dashboard.render.com) → **New** → **Blueprint**
2. Connect your GitHub repo — Render reads `render.yaml` automatically
3. Click **Apply** and wait for the Docker build (~10–15 min first time; `dlib` compiles from source)
4. Once live, copy your API URL, e.g. `https://face-attendance-api.onrender.com`
5. Test: open `https://YOUR-API-URL/health` — should return `{"status":"ok",...}`

> **Persistent data:** The `render.yaml` mounts a 1 GB disk at `/data` for student photos and attendance logs. Do not delete this disk or you lose enrolled students.

---

## Step 3: Deploy Frontend on Vercel

1. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your GitHub repo
2. Set **Root Directory** to `face-attendance/frontend`
3. Add environment variable:

   | Name | Value |
   |------|-------|
   | `NEXT_PUBLIC_API_URL` | `https://face-attendance-api.onrender.com` |

4. Click **Deploy**
5. Open your Vercel URL — allow camera permission when prompted

---

## Step 4: Use the App

1. Open your Vercel URL on any laptop/phone with a webcam
2. Allow **camera access** when the browser asks
3. Click **Register New Student** to enrol faces
4. Students are automatically marked present when recognised

---

## Local Development

**Terminal 1 — Backend:**
```bash
cd face-attendance
.\venv\Scripts\Activate.ps1   # Windows
pip install -r requirements.txt
python api.py
```

**Terminal 2 — Frontend:**
```bash
cd face-attendance/frontend
cp .env.example .env.local   # optional, defaults to localhost:8000
npm run dev
```

Open http://localhost:3000

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| "Backend Offline" on dashboard | Check `NEXT_PUBLIC_API_URL` in Vercel env vars matches your Render URL |
| Camera not working | Allow camera permission; site must be HTTPS (Vercel provides this) |
| Render build fails on dlib | Ensure `Dockerfile` is used (not native Python runtime) |
| Students disappear after redeploy | Confirm persistent disk is mounted at `/data` in Render dashboard |
| CORS errors | Set `CORS_ORIGINS` on Render to your Vercel URL, e.g. `https://your-app.vercel.app` |

---

## Costs (approximate)

| Service | Cost |
|---------|------|
| Vercel (frontend) | Free |
| Render (backend starter) | ~$7/month |
| Render persistent disk (1 GB) | ~$0.25/month |
