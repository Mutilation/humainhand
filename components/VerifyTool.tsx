"use client";

import { useEffect, useState } from "react";
import { sha256Hex, verifyChain, type ChainResult } from "@/lib/chain";
import { parseProofExport, toChain, type ExportEntry } from "@/lib/proofExport";
import { loadPublicExport, slugFromInput } from "@/lib/publicProof";
import { formatPT } from "@/lib/time";

type Loaded = { title: string; proofUrl: string; entries: ExportEntry[]; result: ChainResult };

export function VerifyTool() {
  const [text, setText] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [tab, setTab] = useState<"json" | "text">("json");
  const [probe, setProbe] = useState("");
  const [match, setMatch] = useState<{ hash: string; hits: ExportEntry[] } | null>(null);

  async function check(raw: string) {
    setBusy(true);
    setError(null);
    setLoaded(null);
    setMatch(null);
    try {
      const parsed = parseProofExport(raw);
      const result = await verifyChain(toChain(parsed.entries));
      setLoaded({ ...parsed, result });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that file.");
    } finally {
      setBusy(false);
    }
  }

  const [link, setLink] = useState("");

  async function loadFromSite(input: string) {
    setBusy(true);
    setError(null);
    setLoaded(null);
    setMatch(null);
    try {
      const json = await loadPublicExport(slugFromInput(input), window.location.origin);
      const raw = JSON.stringify(json, null, 2);
      setText(raw);
      setBusy(false);
      await check(raw);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load that proof.");
      setBusy(false);
    }
  }

  // /verify?p=<slug>: fetch that published proof's JSON and check it right away.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("p");
    if (!p) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLink(p);
    loadFromSite(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function readFile(file: File | undefined) {
    if (!file) return;
    const raw = await file.text();
    setText(raw);
    await check(raw);
  }

  async function matchText() {
    if (!loaded) return;
    const hash = await sha256Hex(probe);
    setMatch({ hash, hits: loaded.entries.filter((e) => e.content_hash === hash) });
  }

  const tabBtn = (t: "json" | "text", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === t}
      onClick={() => setTab(t)}
      className={`border-b-2 px-3 py-2 text-sm font-medium ${tab === t ? "border-foreground" : "border-transparent opacity-60 hover:opacity-100"}`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <div role="tablist" className="mb-5 flex gap-2 border-b border-black/10 dark:border-white/15">
        {tabBtn("json", "Check a JSON file")}
        {tabBtn("text", "Check a text")}
      </div>

      {tab === "json" ? (
        <section>
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              readFile(e.dataTransfer.files[0]);
            }}
            className={`mb-3 flex cursor-pointer flex-col items-center gap-1 rounded-md border-2 border-dashed px-4 py-6 text-center text-sm ${dragging ? "border-foreground bg-black/5 dark:bg-white/10" : "border-black/20 dark:border-white/25"}`}
          >
            <span className="font-medium">Drop a HumAInHand JSON export here, or tap to choose a file</span>
            <span className="text-xs opacity-70">The file stays on your device.</span>
            <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => readFile(e.target.files?.[0])} />
          </label>

          <label htmlFor="json-paste" className="mb-1 block text-sm font-medium">
            …or paste the JSON
          </label>
          <textarea
            id="json-paste"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            spellCheck={false}
            className="w-full rounded-md border border-black/20 bg-transparent px-3 py-2 font-mono text-xs dark:border-white/25"
          />
          <button
            type="button"
            onClick={() => check(text)}
            disabled={busy || !text.trim()}
            className="mt-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
          >
            {busy ? "Checking…" : "Verify chain"}
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (link.trim()) loadFromSite(link);
            }}
            className="mt-6 border-t border-black/10 pt-4 dark:border-white/15"
          >
            <label htmlFor="proof-link" className="mb-1 block text-sm font-medium">
              …or load a published proof by its link
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="proof-link"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://humainhand.amplify.app/p/8bcf353b434e"
                className="flex-1 rounded-md border border-black/20 bg-transparent px-3 py-2 text-sm dark:border-white/25"
              />
              <button
                type="submit"
                disabled={busy || !link.trim()}
                className="rounded-md border border-black/20 px-4 py-2 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/25 dark:hover:bg-white/10"
              >
                Load and verify
              </button>
            </div>
            <p className="mt-1 text-xs opacity-70">
              This fetches the public JSON from this site. For a fully independent check, use a downloaded file.
            </p>
          </form>
        </section>
      ) : (
        <section>
          {!loaded ? (
            <p className="text-sm opacity-80">
              First load a JSON export in the “Check a JSON file” tab. Then paste a text here to see whether it matches a
              logged entry exactly (same characters, spaces and line breaks).
            </p>
          ) : (
            <>
              <label htmlFor="probe" className="mb-1 block text-sm font-medium">
                Text to look for in “{loaded.title || "this export"}”
              </label>
              <textarea
                id="probe"
                value={probe}
                onChange={(e) => {
                  setProbe(e.target.value);
                  setMatch(null);
                }}
                rows={6}
                className="w-full rounded-md border border-black/20 bg-transparent px-3 py-2 text-sm dark:border-white/25"
              />
              <button
                type="button"
                onClick={matchText}
                disabled={!probe}
                className="mt-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
              >
                Check text
              </button>
              {match && (
                <div role="status" className="mt-3 text-sm">
                  {match.hits.length ? (
                    match.hits.map((h) => (
                      <p key={h.seq} className="font-medium">
                        ✅ Matches entry #{h.seq}, logged on {formatPT(h.created_at)}
                      </p>
                    ))
                  ) : (
                    <p className="font-medium">No match. Even one changed space or line break gives a different fingerprint.</p>
                  )}
                  <p className="mt-1 break-all font-mono text-xs opacity-70">SHA-256: {match.hash}</p>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      {loaded && tab === "json" && (
        <div role="status" className="mt-5 rounded-md border border-black/10 p-4 dark:border-white/15">
          <p className="text-lg font-semibold">
            {loaded.result.ok
              ? `✅ Verified: chain intact (${loaded.result.count} ${loaded.result.count === 1 ? "entry" : "entries"})`
              : `❌ Chain broken at entry #${loaded.result.brokenAt}`}
          </p>
          {loaded.title && <p className="mt-1 text-sm opacity-80">Project: {loaded.title}</p>}
          {loaded.proofUrl && (
            <p className="text-xs break-all opacity-70">Live proof page (as written in the file): {loaded.proofUrl}</p>
          )}
          {!loaded.result.ok && (
            <ul className="mt-2 list-disc pl-5 text-sm">
              {loaded.result.entries
                .filter((c) => !c.ok)
                .slice(0, 5)
                .map((c) => (
                  <li key={c.seq}>
                    #{c.seq}: {c.reasons.join(", ")}
                  </li>
                ))}
            </ul>
          )}
          <p className="mt-2 text-xs opacity-70">
            Recomputed in this browser with the same recipe the server uses. Nothing was uploaded.
          </p>
        </div>
      )}
    </div>
  );
}
