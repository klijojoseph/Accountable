/** The Supabase client for sign-in. It is null in local mode, when the build has no Supabase settings. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase: SupabaseClient | null = url && publishableKey ? createClient(url, publishableKey) : null;

/** The signed-in person's token for the API, or null when nobody is signed in. */
export async function accessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** Ends the session. The sign-in gate then shows the sign-in screen. */
export async function signOut(): Promise<void> {
  await supabase?.auth.signOut();
}
