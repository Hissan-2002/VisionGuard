# FaceAttend — Frontend

The Next.js dashboard for **VisionGuard**, a browser-based biometric attendance system.

**Live app:** [https://vision-guard-seven.vercel.app/](https://vision-guard-seven.vercel.app/)

---

## What this folder contains

```
frontend/
├── src/
│   ├── app/
│   │   ├── page.tsx        # Main attendance dashboard
│   │   └── layout.tsx      # Root layout
│   ├── components/
│   │   └── CameraFeed.tsx  # Webcam + face detection overlay
│   └── lib/
│       ├── supabase.ts     # Supabase client
│       ├── db.ts           # Students & attendance CRUD
│       └── face.ts         # Face-api model loading & matching
├── .env.example            # Required environment variables
└── package.json
```

This is the **only folder you deploy** to Vercel. Set **Root Directory** to `face-attendance/frontend`.

---

## Features

- Live webcam feed with face detection overlay (green box + name)
- Automatic attendance marking when a registered face is recognised
- Student registration via browser camera
- Real-time roster with present/absent status
- Attendance stats and progress bar
- CSV export
- Cloud sync via Supabase (auto-refresh every 4 seconds)

---

## Environment variables

Create `.env.local` from `.env.example`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_YOUR_KEY
```

| Variable | Source |
|----------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → Data API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API Keys → Publishable key |

---

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in Supabase keys
npm run dev
```

Open http://localhost:3000 and allow camera access.

---

## Deploy to Vercel

1. Import [VisionGuard](https://github.com/Hissan-2002/VisionGuard) on [vercel.com](https://vercel.com)
2. Root Directory: `face-attendance/frontend`
3. Add both `NEXT_PUBLIC_*` env vars
4. Deploy

Full guide: **[DEPLOY.md](../DEPLOY.md)**

---

## Registration guide

1. Open the dashboard
2. Click **Register New Student**
3. Enter the student's full name
4. Position them in the camera feed
5. Click **Capture & Enrol**
6. The system reloads and starts recognising them immediately

---

## Legacy Python backend (optional)

The parent `face-attendance/` folder also contains an optional **Python/FastAPI** backend (`api.py`) for local-only use. It is **not used** in the cloud deployment — production runs face recognition in the browser via `@vladmandic/face-api` and stores data in Supabase.

To run the legacy backend locally:

```bash
cd face-attendance
python -m venv venv
.\venv\Scripts\Activate.ps1   # Windows
pip install -r requirements.txt
python api.py
```

---

## Tech stack

- **Next.js 16** with App Router
- **React 19**
- **Tailwind CSS v4**
- **Framer Motion** — animations
- **Lucide React** — icons
- **@vladmandic/face-api** — browser face recognition
- **@supabase/supabase-js** — cloud database
