// Helpers for connecting the user's Google Calendar via the
// `google-oauth-start` edge function (built by a sibling unit). Both
// functions degrade gracefully when the backend pieces aren't present yet.

import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "@/lib/supabase";

/**
 * Kick off the Google Calendar OAuth flow.
 *
 * Opens the `google-oauth-start` edge function in an auth session, passing
 * the user's Supabase access token so the function can identify them and
 * persist the resulting credentials. Resolves once the browser flow returns.
 */
export async function startGoogleConnect(): Promise<void> {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) {
    throw new Error(
      "Missing EXPO_PUBLIC_SUPABASE_URL — cannot start Google connect.",
    );
  }

  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();
  if (error) throw error;
  if (!session) {
    throw new Error("You must be signed in to connect Google Calendar.");
  }

  const redirectUrl = Linking.createURL("/settings");
  const url =
    `${supabaseUrl}/functions/v1/google-oauth-start` +
    `?token=${encodeURIComponent(session.access_token)}`;

  await WebBrowser.openAuthSessionAsync(url, redirectUrl);
}

/**
 * Returns true if the current user has stored Google credentials.
 *
 * The `google_credentials` table is owned by a sibling unit and may not
 * exist yet. Any error (missing table, no session, RLS, network) is treated
 * as "not connected" rather than thrown, so the Settings screen stays usable.
 */
export async function getGoogleConnectionStatus(): Promise<boolean> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;

    const { data, error } = await supabase
      .from("google_credentials")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) return false;
    return data != null;
  } catch {
    return false;
  }
}
