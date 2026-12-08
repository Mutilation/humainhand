"use client";

import { useEffect, useState } from "react";
import { verifyChain, type ChainEntry, type ChainResult } from "@/lib/chain";

type State =
  | { status: "checking" }
  | { status: "done"; result: ChainResult }
  | { status: "error" };

/**
 * Runs the lib/chain.ts verifier automatically on load. Icon + text (not color alone).
 * Print shows the final state; if printed before the check finishes, it prints "Check at <url>".
 */
export function VerifyBadge({ load, shareUrl }: { load: () => Promise<ChainEntry[]>; shareUrl?: string }) {
  const [state, setState] = useState<State>({ status: "checking" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await load();
        const result = await verifyChain(rows);
        if (!cancelled) setState({ status: "done", result });
      } catch {
        if (!cancelled) setState({ status: "error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const base = "verify-badge inline-flex flex-wrap items-center gap-1 rounded-md border px-3 py-1.5 text-sm font-medium";
  if (state.status === "checking") {
    return (
      <>
        <p role="status" className={`${base} border-black/20 opacity-80 print:hidden dark:border-white/25`}>
          ⏳ Checking chain…
        </p>
        {shareUrl && <p className="hidden text-sm print:block">Chain check: open {shareUrl} to verify in your browser.</p>}
      </>
    );
  }
  if (state.status === "error") {
    return (
      <p role="status" className={`${base} border-black/20 dark:border-white/25`}>
        ⚠️ Couldn&apos;t check the chain right now{shareUrl ? <span className="hidden print:inline"> · check at {shareUrl}</span> : null}
      </p>
    );
  }
  const r = state.result;
  if (r.count === 0) return <p className={`${base} border-black/20 dark:border-white/25`}>No entries to check yet</p>;
  return r.ok ? (
    <p role="status" className={`${base} border-green-600 bg-green-50 text-green-900 dark:bg-green-950/40 dark:text-green-200`}>
      ✅ Verified: chain intact ({r.count} {r.count === 1 ? "entry" : "entries"}) · checked in your browser
    </p>
  ) : (
    <p role="status" className={`${base} border-red-600 bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200`}>
      ❌ Chain broken at entry #{r.brokenAt}
    </p>
  );
}
