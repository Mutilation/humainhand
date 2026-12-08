"use client";

import { useEffect, useState } from "react";
import { backend } from "./backend";

export type SessionUser = { id: string; email?: string | null; name?: string | null };
export type SessionState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "signed-in"; user: SessionUser }
  | { status: "error"; message: string };

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await backend().auth.getSession();
        const user = data?.session?.user as SessionUser | undefined;
        if (!cancelled) setState(user ? { status: "signed-in", user } : { status: "signed-out" });
      } catch (e) {
        if (!cancelled) setState({ status: "error", message: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}
