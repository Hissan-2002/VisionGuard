# VisionGuard (FaceAttend)

A free, cloud-hosted **biometric attendance system** that recognises faces through the browser and stores attendance in the cloud.

**Live app:** [https://vision-guard-seven.vercel.app/](https://vision-guard-seven.vercel.app/)  
**GitHub:** [Hissan-2002/VisionGuard](https://github.com/Hissan-2002/VisionGuard)

Open the link on any phone or laptop with a webcam — no local server required.

---

## Features

- **Real-time face recognition** — webcam runs in the browser; faces are detected and matched automatically
- **Live dashboard** — dark-mode UI with camera feed, attendance stats, and student roster
- **Web-based registration** — enrol students directly from the dashboard
- **Smart attendance logging** — marks each student present once per day (no duplicates)
- **Cloud persistence** — student profiles and attendance stored in Supabase
- **Export CSV** — download today's attendance roster
- **Works anywhere** — open the Vercel URL from any device with a camera

---

## How it works

```
Browser (your device)
  ├── Webcam via getUserMedia
  ├── Face detection + recognition (@vladmandic/face-api)
  └── Reads/writes data via Supabase client
        ↑
Vercel — hosts the Next.js frontend (your public URL)
Supabase — free PostgreSQL database (students + attendance)
```

Face recognition runs **entirely in the browser**. There is no Python server in production.

---

## Project structure

```
VisionGuard/
├── face-attendance/
│   └── frontend/          # Next.js app (deploy this to Vercel)
│       ├── src/
│       │   ├── app/       # Dashboard page
│       │   ├── components/# CameraFeed component
│       │   └── lib/       # Supabase, face-api, database helpers
│       └── .env.example   # Environment variable template
├── supabase/
│   └── schema.sql         # Database tables (run once in Supabase)
├── face-attendance/       # Legacy Python backend (optional, local only)
│   ├── api.py
│   ├── utils.py
│   └── requirements.txt
├── DEPLOY.md              # Full deployment guide
└── README.md              # This file
```

---

## Quick start (use the live app)

1. Go to [https://vision-guard-seven.vercel.app/](https://vision-guard-seven.vercel.app/)
2. **Allow camera** when the browser asks
3. Wait a few seconds for face models to load
4. Click **Register New Student** → enter name → **Capture & Enrol**
5. Stand in front of the camera — you'll be marked **Present** automatically

---

## Deploy your own instance (free)

Stack: **Vercel** (frontend) + **Supabase** (database) — $0/month, no credit card.

| Step | What to do |
|------|------------|
| 1 | Fork/clone [VisionGuard](https://github.com/Hissan-2002/VisionGuard) |
| 2 | Create a free [Supabase](https://supabase.com) project |
| 3 | Run `supabase/schema.sql` in Supabase SQL Editor |
| 4 | Deploy `face-attendance/frontend` to [Vercel](https://vercel.com) |
| 5 | Add env vars (see below) → Deploy |

**Environment variables (Vercel):**

| Name | Where to find it |
|------|------------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → Data API → Project URL (`https://xxx.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API Keys → Publishable key |

Full step-by-step guide: **[DEPLOY.md](./DEPLOY.md)**

---

## Local development

```bash
cd face-attendance/frontend
cp .env.example .env.local   # add your Supabase keys
npm install
npm run dev
```

Open http://localhost:3000

---

## Using the dashboard

| Action | How |
|--------|-----|
| Register a student | Sidebar → **Register New Student** → name → **Capture & Enrol** |
| Mark attendance | Stand in front of the camera — automatic |
| View roster | Main panel shows present/absent with check-in times |
| Delete a student | Hover over a row → click the delete icon |
| Export data | **Export CSV** button (top right) |
| Refresh data | **Sync & Reload System** button |
| Reset camera | **Reset Camera** (below live feed) |

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 16, React 19, Tailwind CSS v4, Framer Motion |
| Face recognition | @vladmandic/face-api (browser, TensorFlow.js) |
| Database | Supabase (PostgreSQL) |
| Hosting | Vercel |
| Legacy backend | Python, FastAPI, OpenCV, face_recognition (local dev only) |

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| "Setup Required" screen | Add Supabase env vars in Vercel → redeploy |
| "Database Offline" | Run `schema.sql` in Supabase; verify API keys |
| Camera not working | Allow camera permission; use Chrome or Edge |
| Black camera feed | Hard refresh (`Ctrl+Shift+R`); click **Reset Camera** |
| No face box / name label | Wait 10s for models to load; improve lighting; re-register if needed |
| "No face detected" on register | Face the camera directly; hold still; try again |
| Already marked present | One check-in per day — view time in the roster table |
| Duplicate name on register | Delete the existing student first, then re-register |

---

## Cost

| Service | Cost |
|---------|------|
| Vercel (hobby) | Free |
| Supabase (free tier) | Free |
| **Total** | **$0/month** |
