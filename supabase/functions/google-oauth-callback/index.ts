// Supabase Edge Function: google-oauth-callback
// Google redirects here with ?code= and ?state=<user_id> after consent. We
// exchange the code for tokens and persist them in google_credentials keyed by
// the state user id (written with the service role, bypassing RLS), then deep
// link back into the app. Runs in a browser redirect (verify_jwt = false); the
// user id is trusted via the `state` we ourselves set in google-oauth-start.
//
// Required secrets:
//   GOOGLE_CLIENT_ID            — Google OAuth client id
//   GOOGLE_CLIENT_SECRET        — Google OAuth client secret
//   SUPABASE_URL                — used for the redirect_uri + DB client
//   SUPABASE_SERVICE_ROLE_KEY   — service-role client that writes tokens

import { createClient } from "npm:@supabase/supabase-js@^2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const APP_DEEP_LINK = "aicopilot://settings?google=connected";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
    const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!clientId || !clientSecret || !supabaseUrl || !serviceKey) {
      return json({ error: "Server missing Google/Supabase config" }, 500);
    }

    const params = new URL(req.url).searchParams;
    const code = params.get("code");
    const state = params.get("state"); // = user id set by google-oauth-start
    if (!code || !state) {
      return json({ error: "Missing code or state" }, 400);
    }

    const redirectUri = `${supabaseUrl}/functions/v1/google-oauth-callback`;

    // Exchange the authorization code for access + refresh tokens.
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      const detail = await tokenRes.text();
      console.error("Google token exchange error:", tokenRes.status, detail);
      return json({ error: "Google token exchange failed." }, 502);
    }

    const tokens = await tokenRes.json();
    const expiry = new Date(
      Date.now() + (tokens.expires_in ?? 0) * 1000,
    ).toISOString();

    // Persist tokens with the service role (bypasses RLS).
    const supabase = createClient(supabaseUrl, serviceKey);
    const { error } = await supabase.from("google_credentials").upsert(
      {
        user_id: state,
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expiry,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    if (error) {
      console.error("google_credentials upsert error:", error);
      return json({ error: "Failed to store Google credentials." }, 500);
    }

    return new Response(null, {
      status: 302,
      headers: { ...corsHeaders, Location: APP_DEEP_LINK },
    });
  } catch (err) {
    console.error("google-oauth-callback error:", err);
    return json({ error: String(err) }, 500);
  }
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
