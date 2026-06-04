"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

export default function SettingsPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    // google_credentials may not exist yet in some environments — treat any
    // error as "not connected".
    supabase
      .from("google_credentials")
      .select("user_id")
      .maybeSingle()
      .then(({ data }) => setConnected(!!data))
      .then(undefined, () => setConnected(false));
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  function connectGoogle() {
    // Kicks off the shared google-oauth-start Edge Function. NOTE: the OAuth
    // callback currently deep-links back to the native app scheme; for the web
    // PWA it needs a web redirect target (tracked as a follow-up).
    supabase.auth.getSession().then(({ data }) => {
      const token = data.session?.access_token;
      const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (token && base) {
        window.location.href = `${base}/functions/v1/google-oauth-start?token=${token}`;
      }
    });
  }

  return (
    <main className="mx-auto min-h-screen max-w-md px-5">
      <header className="flex items-center justify-between py-4">
        <Link href="/" className="text-accent">
          ← Capture
        </Link>
        <h1 className="text-xl font-bold">Settings</h1>
        <span className="w-16" />
      </header>

      <section className="mt-4 rounded-2xl border border-border bg-surface p-5">
        <p className="text-sm text-muted">Signed in as</p>
        <p className="mt-1 font-semibold">{email ?? "…"}</p>
        <button
          onClick={signOut}
          className="mt-4 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-hot"
        >
          Sign out
        </button>
      </section>

      <section className="mt-4 rounded-2xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold">Google Calendar</p>
            <p className="text-sm text-muted">
              {connected ? "Connected" : "Push dated tasks to your calendar"}
            </p>
          </div>
          {!connected && (
            <button
              onClick={connectGoogle}
              className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-bg"
            >
              Connect
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
