"use client";

import { useState } from "react";
import { verifyChain, type ChainEntry, type ChainResult } from "@/lib/chain";

/** Recomputes every hash in this browser with Web Crypto. `load` fetches fresh rows from the Data API. */
export function VerifyChain({ load, label = "Verify chain" }: { load: () => Promise<ChainEntry[]>; label?: string }) {
  const [state, setState] = useState<
    { status: "idle" } | { status: "running" } | { status: "done"; result: ChainResult } | { status: "error"; message: string }
  >({ status: "idle" });

  async function run() {
    setState({ status: "running" });
    try {
      const rows = await load();
      setState({ status: "done", result: await verifyChain(rows) });
    } catch (e) {
      setState({ status: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }

  return (
    <div className="verify">
      <button
        type="button"
        onClick={run}
        disabled={state.status === "running"}
        className="rounded-md border border-black/20 px-4 py-2 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/25 dark:hover:bg-white/10 print:hidden"
      >
        {state.status === "running" ? "Verifying…" : label}
      </button>
      {state.status === "error" && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
          Couldn&apos;t verify: {state.message}
        </p>
      )}
      {state.status === "done" && (
        <div className="mt-3 text-sm">
          <p className={`font-semibold ${state.result.ok ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`}>
            {state.result.count === 0
              ? "No entries to verify."
              : state.result.ok
                ? `✅ Verified: chain intact (${state.result.count} ${state.result.count === 1 ? "entry" : "entries"})`
                : `❌ Chain broken at entry #${state.result.brokenAt}`}
          </p>
          <ul className="mt-1 space-y-0.5 font-mono text-xs">
            {state.result.entries.map((c) => (
              <li key={c.seq}>
                {c.ok ? "✅" : "❌"} #{c.seq} {c.ok ? "ok" : c.reasons.join(", ")}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs opacity-60">
            Recomputed in your browser with Web Crypto SHA-256. Recipe: <code>lib/chain.ts</code>.
          </p>
        </div>
      )}
    </div>
  );
}
