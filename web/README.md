# AI Co-pilot — Web (PWA)

The web/PWA frontend. Same product as the native Expo app, same Supabase
backend (DB + Edge Functions) — this one runs in the browser and installs to
your home screen via **Share → Add to Home Screen**. Best for fast testing:
build on desktop, refresh, and try it on your phone instantly.

## What's here

- **Next.js 14 (App Router) + Tailwind**, dark theme matching the native app.
- **PWA**: `app/manifest.ts` + generated icons (`app/icon.tsx`, `app/apple-icon.tsx`) + apple-web-app meta → installable.
- **Auth**: Supabase magic link (`/login`), session-gated app.
- **Capture** (`/`): big mic button → browser `MediaRecorder` → `transcribe` → `extract-tasks` → editable review → save.
- **Lists** (`/lists`): browse folders/subsections, complete/delete tasks.
- **Settings** (`/settings`): sign out, connect Google Calendar.

The backend is shared with the native app — see `../supabase`.

## Run locally

```bash
cd web
npm install
cp .env.example .env.local      # fill in NEXT_PUBLIC_SUPABASE_URL + ANON_KEY
npm run dev                     # http://localhost:3000
```

You still need the Supabase project + Edge Functions deployed (see the root
README): `transcribe`, `extract-tasks` (and `sync-calendar` for calendar).

## Deploy to Vercel

1. Push the repo to GitHub.
2. In Vercel, **New Project → import the repo**, and set **Root Directory = `web`**.
3. Add Environment Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Deploy. Open the URL on your phone → **Share → Add to Home Screen**.

In Supabase **Auth → URL Configuration**, add your Vercel URL (and
`http://localhost:3000`) to the allowed redirect URLs so magic links return
to the app.

## Known follow-ups

- The Google OAuth callback (`supabase/functions/google-oauth-callback`)
  currently deep-links to the native app scheme (`aicopilot://`). For the web
  PWA it should redirect back to the web origin — small backend tweak (pass a
  `redirect` param through `state`).
- Task detail/edit screen not yet ported to web (lists screen supports
  complete + delete inline).
- Optional: add a service worker (e.g. `next-pwa`) for offline caching.
