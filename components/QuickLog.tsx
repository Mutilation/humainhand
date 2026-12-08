"use client";

import { useEffect, useRef, useState } from "react";
import { backend, friendlyError } from "@/lib/backend";
import { MAX_TOOL, parseFrameLinks } from "@/lib/frames";
import { ENTRY_TYPES, SOURCE_LABELS } from "@/lib/labels";
import { formatPT } from "@/lib/time";

export type LoggedEntry = {
  id: string;
  seq: number;
  entry_type: string;
  source_label: string;
  content: string;
  note: string | null;
  created_at: string;
  content_hash: string;
  prev_hash: string;
  chain_hash: string;
  tool: string | null;
  frame_links: string | null;
};

export const ENTRY_COLS =
  "id, seq, entry_type, source_label, content, note, created_at, content_hash, prev_hash, chain_hash, tool, frame_links";

const lastKey = (projectId: string) => `humainhand:last:${projectId}`;

/** "+ Log a step": paste, tap a type and a label, save. Never loses the text on failure. */
export function QuickLog({ projectId, onLogged }: { projectId: string; onLogged: (e: LoggedEntry) => void }) {
  const [open, setOpen] = useState(false);
  const [entryType, setEntryType] = useState("lyric_draft");
  const [source, setSource] = useState("human");
  const [content, setContent] = useState("");
  const [note, setNote] = useState("");
  const [tool, setTool] = useState("");
  const [frames, setFrames] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logged, setLogged] = useState<LoggedEntry | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Remember the last type and label used in this project (this browser).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(lastKey(projectId)) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from localStorage
      if (saved?.type && ENTRY_TYPES.some((t) => t.value === saved.type)) setEntryType(saved.type);
      if (saved?.source && SOURCE_LABELS.some((s) => s.value === saved.source)) setSource(saved.source);
    } catch {}
  }, [projectId]);

  useEffect(() => {
    if (open) textRef.current?.focus();
  }, [open]);

  async function save() {
    if (busy) return;
    if (!content.trim()) {
      setError("Paste or type something first.");
      textRef.current?.focus();
      return;
    }
    const parsed = parseFrameLinks(frames);
    if (parsed.error) return setError(parsed.error);
    if (tool.trim().length > MAX_TOOL) return setError(`"Tool used" is limited to ${MAX_TOOL} characters.`);
    setBusy(true);
    setError(null);
    try {
      const { data, error } = await backend()
        .from("entries")
        .insert({
          project_id: projectId,
          entry_type: entryType,
          source_label: source,
          content,
          note: note.trim() || null,
          tool: tool.trim() || null,
          frame_links: parsed.links.length ? parsed.links.join("\n") : null,
        })
        .select(ENTRY_COLS)
        .single();
      if (error) {
        setError(friendlyError(error, "Couldn't save. Your text is still here; try again."));
        return;
      }
      const row = data as LoggedEntry;
      try {
        localStorage.setItem(lastKey(projectId), JSON.stringify({ type: entryType, source }));
      } catch {}
      setLogged(row);
      setContent("");
      setNote("");
      setFrames("");
      onLogged(row);
      textRef.current?.focus();
    } catch (e) {
      setError(e instanceof Error ? `${e.message} Your text is still here.` : "Couldn't save. Your text is still here.");
    } finally {
      setBusy(false);
    }
  }

  const choice = (active: boolean) =>
    `min-h-11 rounded-md border px-3 py-2 text-sm font-medium transition ${
      active
        ? "border-foreground bg-foreground text-background"
        : "border-black/20 hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10"
    }`;
  const field =
    "w-full rounded-md border border-black/20 bg-transparent px-3 py-2 outline-none focus:border-black/60 dark:border-white/25 dark:focus:border-white/60";

  return (
    <div className="mb-6 print:hidden">
      <div className="sticky top-0 z-20 -mx-4 bg-background/95 px-4 py-2 backdrop-blur sm:static sm:mx-0 sm:px-0">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="w-full rounded-md bg-foreground px-4 py-3 text-base font-semibold text-background sm:w-auto"
          aria-expanded={open}
        >
          {open ? "Close" : "+ Log a step"}
        </button>
      </div>

      {logged && (
        <p role="status" className="mt-2 rounded-md border border-green-600 bg-green-50 px-3 py-2 text-sm text-green-900 dark:bg-green-950/40 dark:text-green-200">
          ✅ Logged as entry #{logged.seq} at {formatPT(logged.created_at)} · chain{" "}
          <span className="font-mono" title={logged.chain_hash}>{logged.chain_hash.slice(0, 12)}…</span>
        </p>
      )}

      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="mt-3 flex flex-col gap-4 rounded-md border border-black/10 p-4 dark:border-white/15"
        >
          <textarea
            ref={textRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                save();
              }
            }}
            rows={8}
            placeholder="Paste or type: lyrics, a prompt, an edit…"
            className={`${field} font-mono text-[15px]`}
            aria-label="Content"
          />

          <fieldset>
            <legend className="mb-1 text-sm opacity-80">Type</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {ENTRY_TYPES.map((t) => (
                <button key={t.value} type="button" aria-pressed={entryType === t.value} onClick={() => setEntryType(t.value)} className={choice(entryType === t.value)}>
                  {t.label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-1 text-sm opacity-80">Source</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {SOURCE_LABELS.map((s) => (
                <button key={s.value} type="button" aria-pressed={source === s.value} onClick={() => setSource(s.value)} className={choice(source === s.value)}>
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>

          <details className="rounded-md border border-black/10 px-3 py-2 dark:border-white/15">
            <summary className="cursor-pointer text-sm font-medium">More: note, tool used, frame links</summary>
            <div className="mt-3 flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-sm">
                Note (optional)
                <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="e.g. rewrote chorus to add personal story" className={field} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Tool used (optional)
                <input value={tool} onChange={(e) => setTool(e.target.value)} maxLength={MAX_TOOL} placeholder="e.g. Pixverse, HappyWan, Suno" className={field} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Frame links (optional, up to 3 https:// image links, one per line)
                <textarea value={frames} onChange={(e) => setFrames(e.target.value)} rows={3} placeholder="https://…" className={`${field} font-mono text-xs`} />
                <span className="text-xs opacity-60">Logged once and can&apos;t be changed, but not part of the hash.</span>
              </label>
            </div>
          </details>

          {error && (
            <p role="alert" className="rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy} className="min-h-11 rounded-md bg-foreground px-6 py-2 font-semibold text-background disabled:opacity-50">
              {busy ? "Saving…" : "Save"}
            </button>
            <span className="hidden text-xs opacity-60 sm:inline">Ctrl+Enter / ⌘+Enter</span>
          </div>
          <p className="text-xs opacity-60">Entries can&apos;t be edited or deleted. The server sets the time and hashes.</p>
        </form>
      )}
    </div>
  );
}
