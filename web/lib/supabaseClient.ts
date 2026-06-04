"use client";

import { createClient } from "@supabase/supabase-js";

// Public by design — the anon key is gated by Row Level Security. The
// privileged keys (Whisper, Claude, Google) live only in the Supabase Edge
// Functions, never in this web bundle.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

if (!url || !anonKey) {
  // eslint-disable-next-line no-console
  console.warn(
    "[supabase] Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY. " +
      "Copy web/.env.example to web/.env.local and fill them in.",
  );
}

// Fall back to harmless placeholders so a missing env var can't crash the
// build/prerender (createClient throws on an empty URL). On Vercel the real
// NEXT_PUBLIC_* values are inlined at build time.
export const supabase = createClient(
  url || "https://placeholder.supabase.co",
  anonKey || "placeholder-anon-key",
  {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // On web we want Supabase to parse the magic-link token from the URL hash.
    detectSessionInUrl: true,
  },
});
