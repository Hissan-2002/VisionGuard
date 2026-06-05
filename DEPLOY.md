# Free Cloud Deployment (Vercel + Supabase)

100% free. No credit card. Open your URL from anywhere — webcam, registration, and attendance all work in the browser.

**Live example:** [https://vision-guard-seven.vercel.app/](https://vision-guard-seven.vercel.app/)

## Architecture

```
Browser (any device)
  ├── webcam + face recognition (runs in browser)
  └── Supabase (free database — students + attendance)
        ↑
Vercel (hosts the Next.js app — your public URL)
```

No Python server. No Render. No card required.

---

## Step 1: Create free Supabase database (2 min)

1. Go to [supabase.com](https://supabase.com) → **Start your project** (free, email only)
2. Create a new project (pick a region close to you, set a DB password)
3. Wait for it to finish provisioning
4. Go to **SQL Editor** → **New query**
5. Paste the contents of [`supabase/schema.sql`](./supabase/schema.sql) → **Run**
6. Go to **Project Settings** → **API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **Publishable key** (`sb_publishable_...`) → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## Step 2: Deploy on Vercel (3 min)

1. Go to [vercel.com](https://vercel.com) → sign in with GitHub
2. **Add New Project** → import **[Hissan-2002/VisionGuard](https://github.com/Hissan-2002/VisionGuard)**
3. Set **Root Directory** to `face-attendance/frontend`
4. Add **Environment Variables**:

   | Name | Value |
   |------|-------|
   | `NEXT_PUBLIC_SUPABASE_URL` | your Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | your Supabase anon key |

5. Click **Deploy**
6. Open your Vercel URL → **Allow camera** when prompted

---

## Step 3: Use the app

1. Open your Vercel URL on any phone/laptop with a webcam
2. Click **Register New Student** → enter name → **Capture & Enrol**
3. Students are auto-marked present when their face is recognised
4. Data is stored in Supabase (persists across sessions)

---

## Local development

```bash
cd face-attendance/frontend
cp .env.example .env.local   # fill in Supabase keys
npm install
npm run dev
```

Open http://localhost:3000

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| "Setup Required" screen | Add both Supabase env vars in Vercel → **Settings → Environment Variables** → Redeploy |
| "Database Offline" | Run `schema.sql` in Supabase SQL Editor; check keys are correct |
| Camera not working | Allow camera permission; site must be HTTPS (Vercel provides this) |
| Face not recognised | Re-register with good lighting, face centered |
| Duplicate name error | That student name already exists — use a different name or delete the old one |

---

## Cost

| Service | Cost |
|---------|------|
| Vercel (hobby) | Free |
| Supabase (free tier) | Free |
| **Total** | **$0/month** |
