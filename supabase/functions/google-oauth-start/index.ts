// Supabase Edge Function: google-oauth-start
// Kicks off the Google Calendar OAuth flow. Runs in a browser redirect, so it
// can't carry the Supabase JWT in a header (verify_jwt = false). Instead the
// caller passes their Supabase access token in ?token=, which we verify and
// decode to the user id; that id is threaded through as the OAuth `state`.
//
// Required secrets:
//   GOOGLE_CLIENT_ID      — Google OAuth client id
//   SUPABASE_URL          — used to build the callback redirect_uri
//   SUPABASE_ANON_KEY     — anon client used to verify the caller's token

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
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!clientId || !supabaseUrl || !anonKey) {
      return json({ error: "Server missing Google/Supabase config" }, 500);
    }

    const token = new URL(req.url).searchParams.get("token");
    if (!token) {
      return json({ error: "Missing ?token= (Supabase access token)" }, 400);
    }

    // Verify the token and resolve the user id via an anon client.
    const supabase = createClient(supabaseUrl, anonKey);
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      return json({ error: "Invalid Supabase token" }, 401);
    }
    const userId = data.user.id;

    const redirectUri = `${supabaseUrl}/functions/v1/google-oauth-callback`;

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set(
      "scope",
      "https://www.googleapis.com/auth/calendar.events",
    );
    authUrl.searchParams.set("access_type", "offline");
    authUrl.searchParams.set("prompt", "consent");
    authUrl.searchParams.set("state", userId);

    return new Response(null, {
      status: 302,
      headers: { ...corsHeaders, Location: authUrl.toString() },
    });
  } catch (err) {
    console.error("google-oauth-start error:", err);
    return json({ error: String(err) }, 500);
  }
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
