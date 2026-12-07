import { useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { SignInScreen } from "./SignInScreen";
import { supabase } from "./supabase";

/** undefined while the session is being read, null when nobody is signed in. */
function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return session;
}

/** Shows the sign-in screen until someone is signed in. In local mode there is no sign-in, so it shows the app. */
export function AuthGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const client = supabase;
  if (!client) return children;
  if (session === undefined) return null;
  if (session === null) {
    return (
      <SignInScreen
        signIn={async (email, password) => {
          const { error } = await client.auth.signInWithPassword({ email, password });
          return error ? (error.status === 400 ? "wrong" : "unreachable") : "ok";
        }}
      />
    );
  }
  return children;
}
