# AI Co-pilot 🎙️✅

Talk, and it sorts your life out. Tap the mic, brain-dump what's going on, and the
app turns your voice into actionable to-do items — automatically filed into the
right list, prioritized, dated, and pushed to your calendar.

Built for the entrepreneur / parent / human who has a million things going on and
is sick of every other to-do app making *you* do the filing.

---

## The core loop

```
📱 Tap mic → 🗣️ talk → 🔊 Whisper (speech→text)
   → 🧠 Claude (extract structured tasks)
   → 🗄️ Supabase (store, synced)
   → 📅 Google Calendar (anything with a due date)
```

You say:

> "I need to call the plumber, finish the Q3 deck by Friday, and sign Emma up for soccer."

You get three tasks, auto-filed:

| Task | List | Due | Priority |
|------|------|-----|----------|
| Call the plumber | Personal | — | medium |
| Finish the Q3 deck | Work › Deliverables | Fri | high |
| Sign Emma up for soccer | Family | — | medium |

---

## Tech stack & why

| Layer | Choice | Why |
|-------|--------|-----|
| App | **Expo (React Native)** | Run on your phone *today* via Expo Go; ship to the App Store later with `eas build` — same code. Android for free. |
| Speech→text | **OpenAI Whisper** | High accuracy on long brain-dumps, accents, background noise. |
| Brain | **Claude (`claude-opus-4-8`)** | Turns a messy transcript into structured, routed, prioritized tasks. |
| Data | **Supabase (Postgres)** | Tasks sync across devices; row-level security per user. |
| Calendar | **Google Calendar API** | Tasks with a due date become events. |
| Secrets | **Supabase Edge Functions (Deno)** | API keys live server-side — never shipped in the app. |

**Security note:** the phone app never holds the Whisper, Claude, or Google keys.
It records audio and renders results; all the privileged calls run inside Edge
Functions. This is the single most important architectural decision — a shipped
mobile app can be decompiled, so embedded keys = leaked keys.

---

## Repo layout

```
app/                      Expo Router screens
  _layout.tsx             Root navigation
  index.tsx               Home — the big mic button
src/
  lib/
    supabase.ts           Supabase client
    recorder.ts           Audio recording helper
  api/
    transcribe.ts         → calls the /transcribe Edge Function
    extractTasks.ts       → calls the /extract-tasks Edge Function
  theme.ts                Colors / spacing
  types.ts                Shared TypeScript types
supabase/
  migrations/
    0001_init.sql         Tables: lists, tasks (+ RLS, default lists)
  functions/
    transcribe/           Whisper proxy (audio → text)
    extract-tasks/        Claude proxy (text → structured tasks)
.env.example              What you need to fill in
```

---

## Getting started

### 0. Prereqs
- Node 18+ and `npm`
- The Expo Go app on your iPhone ([App Store](https://apps.apple.com/app/expo-go/id982107779))
- A [Supabase](https://supabase.com) project (free tier is fine)
- An [OpenAI API key](https://platform.openai.com) (for Whisper)
- An [Anthropic API key](https://console.anthropic.com) (for Claude)

### 1. Install
```bash
npm install
cp .env.example .env       # fill in your Supabase URL + anon key
```

### 2. Set up the database
Install the Supabase CLI, then:
```bash
supabase link --project-ref <your-project-ref>
supabase db push           # applies supabase/migrations/0001_init.sql
```

### 3. Deploy the Edge Functions
```bash
# Server-side secrets (never in the app):
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
supabase secrets set OPENAI_API_KEY=sk-...

supabase functions deploy transcribe
supabase functions deploy extract-tasks
```

### 4. Run the app on your phone
```bash
npx expo start
```
Scan the QR code with your iPhone camera → opens in Expo Go. Tap the mic and talk.

---

## Roadmap

- [x] Project scaffold + architecture
- [x] Database schema (lists, tasks, RLS, default lists)
- [x] `transcribe` Edge Function (Whisper)
- [x] `extract-tasks` Edge Function (Claude, structured output)
- [x] Home screen with the big mic button
- [ ] Wire recording → transcribe → extract → save end-to-end
- [ ] List/task browsing UI
- [ ] Google Calendar sync for dated tasks
- [ ] Auth (Supabase magic link)
- [ ] `eas build` → TestFlight → App Store

---

*Built with [Claude Code](https://claude.com/claude-code).*
