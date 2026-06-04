// Supabase Edge Function: sync-calendar
// Creates a Google Calendar event for a dated task and writes the resulting
// event id back to tasks.calendar_event_id. Called with the user's Supabase
// JWT (verify_jwt = true), so we identify the user from the Authorization
// bearer token. Reads/writes go through the service role since tokens live in
// google_credentials. Refreshes the Google access token when expired.
//
// Input JSON:  { task_id }
// Output JSON: { event_id }  (or { skipped: "..." } when not applicable)
//
// Required secrets:
//   GOOGLE_CLIENT_ID            — Google OAuth client id (token refresh)
//   GOOGLE_CLIENT_SECRET        — Google OAuth client secret (token refresh)
//   SUPABASE_URL                — Supabase project URL
//   SUPABASE_SERVICE_ROLE_KEY   — service-role client (creds + tasks)
//   SUPABASE_ANON_KEY           — anon client used to resolve the caller

import { createClient } from "npm:@supabase/supabase-js@^2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
    const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!clientId || !clientSecret || !supabaseUrl || !serviceKey || !anonKey) {
      return json({ error: "Server missing Google/Supabase config" }, 500);
    }

    const { task_id } = await req.json();
    if (!task_id) {
      return json({ error: "Missing task_id" }, 400);
    }

    // Identify the caller from their bearer token.
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) {
      return json({ error: "Missing Authorization bearer token" }, 401);
    }

    const anon = createClient(supabaseUrl, anonKey);
    const { data: userData, error: userErr } = await anon.auth.getUser(token);
    if (userErr || !userData?.user) {
      return json({ error: "Invalid Supabase token" }, 401);
    }
    const userId = userData.user.id;

    // Service-role client for credentials + task access (bypasses RLS, so we
    // always scope queries to this user's id explicitly).
    const admin = createClient(supabaseUrl, serviceKey);

    const { data: creds, error: credsErr } = await admin
      .from("google_credentials")
      .select("access_token, refresh_token, expiry")
      .eq("user_id", userId)
      .maybeSingle();

    if (credsErr) {
      console.error("google_credentials load error:", credsErr);
      return json({ error: "Failed to load Google credentials." }, 500);
    }
    if (!creds) {
      return json({ skipped: "not connected" });
    }

    // Refresh the access token if it's expired (or about to expire).
    let accessToken = creds.access_token as string | null;
    const expiryMs = creds.expiry ? new Date(creds.expiry).getTime() : 0;
    if (!accessToken || expiryMs <= Date.now()) {
      if (!creds.refresh_token) {
        return json({ skipped: "not connected" });
      }

      const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: "refresh_token",
          refresh_token: creds.refresh_token as string,
        }),
      });

      if (!refreshRes.ok) {
        const detail = await refreshRes.text();
        console.error("Google token refresh error:", refreshRes.status, detail);
        return json({ error: "Google token refresh failed." }, 502);
      }

      const refreshed = await refreshRes.json();
      accessToken = refreshed.access_token;
      const newExpiry = new Date(
        Date.now() + (refreshed.expires_in ?? 0) * 1000,
      ).toISOString();

      const { error: persistErr } = await admin
        .from("google_credentials")
        .update({ access_token: accessToken, expiry: newExpiry, updated_at: new Date().toISOString() })
        .eq("user_id", userId);
      if (persistErr) {
        console.error("google_credentials refresh persist error:", persistErr);
      }
    }

    // Load the task (scoped to the user).
    const { data: task, error: taskErr } = await admin
      .from("tasks")
      .select("id, title, notes, due_date")
      .eq("id", task_id)
      .eq("user_id", userId)
      .maybeSingle();

    if (taskErr) {
      console.error("task load error:", taskErr);
      return json({ error: "Failed to load task." }, 500);
    }
    if (!task) {
      return json({ error: "Task not found" }, 404);
    }
    if (!task.due_date) {
      return json({ skipped: "task has no due_date" });
    }

    // Build an all-day event for the due date. Google all-day events use
    // inclusive start.date and exclusive end.date, so end = the next day.
    const start = task.due_date as string; // YYYY-MM-DD
    const end = nextDay(start);

    const eventBody = {
      summary: task.title,
      description: task.notes ?? undefined,
      start: { date: start },
      end: { date: end },
    };

    const eventRes = await fetch(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventBody),
      },
    );

    if (!eventRes.ok) {
      const detail = await eventRes.text();
      console.error("Google Calendar event error:", eventRes.status, detail);
      return json({ error: "Failed to create calendar event." }, 502);
    }

    const event = await eventRes.json();
    const eventId = event.id as string;

    const { error: writeErr } = await admin
      .from("tasks")
      .update({ calendar_event_id: eventId })
      .eq("id", task_id)
      .eq("user_id", userId);
    if (writeErr) {
      console.error("calendar_event_id write error:", writeErr);
      return json({ error: "Failed to save calendar event id." }, 500);
    }

    return json({ event_id: eventId });
  } catch (err) {
    console.error("sync-calendar error:", err);
    return json({ error: String(err) }, 500);
  }
});

// Returns the YYYY-MM-DD date one day after the given YYYY-MM-DD string,
// using UTC arithmetic so it never shifts due to local timezone.
function nextDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
