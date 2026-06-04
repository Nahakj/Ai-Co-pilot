"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/lib/useSession";

/**
 * Redirects unauthenticated users to /login (except when already there).
 * Wraps the whole app in the root layout.
 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, loading } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  const onLogin = pathname === "/login";

  useEffect(() => {
    if (!loading && !session && !onLogin) {
      router.replace("/login");
    }
  }, [loading, session, onLogin, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted">
        Loading…
      </div>
    );
  }

  if (!session && !onLogin) {
    return null; // redirecting
  }

  return <>{children}</>;
}
