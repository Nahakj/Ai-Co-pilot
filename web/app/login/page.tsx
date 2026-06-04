"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useSession } from "@/lib/useSession";

export default function LoginPage() {
  const { session, loading } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // If already signed in (e.g. magic-link just resolved), go home.
  useEffect(() => {
    if (!loading && session) router.replace("/");
  }, [loading, session, router]);

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo:
            typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      if (error) throw error;
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6">
      <h1 className="text-4xl font-extrabold">Co-pilot</h1>
      <p className="mt-2 text-muted">Talk, and it sorts your life out.</p>

      {sent ? (
        <div className="mt-10 max-w-sm rounded-2xl border border-border bg-surface p-6 text-center">
          <p className="text-lg font-semibold">Check your email</p>
          <p className="mt-2 text-sm text-muted">
            We sent a sign-in link to {email}. Open it on this device.
          </p>
          <button
            onClick={() => setSent(false)}
            className="mt-4 text-sm text-accent"
          >
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={sendLink} className="mt-10 w-full max-w-sm">
          <input
            type="email"
            inputMode="email"
            autoCapitalize="none"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-text outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={busy}
            className="mt-3 w-full rounded-xl bg-accent py-3 font-semibold text-bg disabled:opacity-50"
          >
            {busy ? "Sending…" : "Send magic link"}
          </button>
          {error && <p className="mt-3 text-sm text-hot">{error}</p>}
        </form>
      )}
    </main>
  );
}
