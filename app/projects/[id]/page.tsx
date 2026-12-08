"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Hash, formatUtc } from "@/components/Hash";
import { SourceBadge } from "@/components/SourceBadge";
import { Timeline, type TimelineEntry } from "@/components/Timeline";
import { VerifyChain } from "@/components/VerifyChain";
import { backend, friendlyError } from "@/lib/backend";
import type { ChainEntry } from "@/lib/chain";
import { ENTRY_TYPES, SOURCE_LABELS, entryTypeLabel } from "@/lib/labels";
import { useSession } from "@/lib/useSession";

type Project = { id: string; title: string; created_at: string; is_public: boolean; public_slug: string | null };
type Entry = TimelineEntry & { id: string };

const ENTRY_COLS = "id, seq, entry_type, source_label, content, note, created_at, content_hash, prev_hash, chain_hash";

function PublishControls({ project, onChange }: { project: Project; onChange: (p: Project) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);
  const shareUrl = project.public_slug ? `${window.location.origin}/p/${project.public_slug}` : "";

  async function setPublic(isPublic: boolean) {
    setBusy(true);
    setError(null);
    const { data, error } = await backend()
      .from("projects")
      .update({ is_public: isPublic })
      .eq("id", project.id)
      .select("id, title, created_at, is_public, public_slug")
      .single();
    setBusy(false);
    setConfirming(false);
    if (error) return setError(friendlyError(error, "Couldn't change sharing."));
    onChange(data as Project);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn't copy. Select the link and copy it by hand.");
    }
  }

  return (
    <section className="mb-6 rounded-md border border-black/10 p-4 text-sm dark:border-white/15 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">Proof page: {project.is_public ? "published" : "private"}</p>
          <p className="text-xs opacity-70">
            Publishing makes this project&apos;s entries (lyrics, prompts, notes) visible to anyone with the link, without
            signing in.
          </p>
        </div>
        {project.is_public ? (
          <button
            onClick={() => setPublic(false)}
            disabled={busy}
            className="rounded-md border border-black/20 px-3 py-1.5 hover:bg-black/5 disabled:opacity-50 dark:border-white/25 dark:hover:bg-white/10"
          >
            {busy ? "…" : "Unpublish"}
          </button>
        ) : confirming ? (
          <span className="flex gap-2">
            <button
              onClick={() => setPublic(true)}
              disabled={busy}
              className="rounded-md bg-foreground px-3 py-1.5 font-medium text-background disabled:opacity-50"
            >
              {busy ? "Publishing…" : "Yes, publish"}
            </button>
            <button onClick={() => setConfirming(false)} className="rounded-md border border-black/20 px-3 py-1.5 dark:border-white/25">
              Cancel
            </button>
          </span>
        ) : (
          <button
            onClick={() => setConfirming(true)}
            className="rounded-md bg-foreground px-3 py-1.5 font-medium text-background"
          >
            Publish proof page
          </button>
        )}
      </div>
      {project.is_public && shareUrl && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input readOnly value={shareUrl} onFocus={(e) => e.target.select()} className="flex-1 rounded-md border border-black/20 bg-transparent px-3 py-1.5 font-mono text-xs dark:border-white/25" />
          <span className="flex gap-2">
            <button onClick={copy} className="rounded-md border border-black/20 px-3 py-1.5 hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10">
              {copied ? "Copied!" : "Copy link"}
            </button>
            <a href={shareUrl} target="_blank" rel="noopener" className="rounded-md border border-black/20 px-3 py-1.5 hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10">
              Open
            </a>
          </span>
        </div>
      )}
      {!project.is_public && project.public_slug && (
        <p className="mt-2 text-xs opacity-70">Publishing again reuses the same link: /p/{project.public_slug}</p>
      )}
      {error && <p role="alert" className="mt-2 text-red-700 dark:text-red-300">{error}</p>}
    </section>
  );
}

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const session = useSession();
  const [project, setProject] = useState<Project | null>(null);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<"entries" | "timeline">("entries");

  const [entryType, setEntryType] = useState<string>("lyric_draft");
  const [source, setSource] = useState<string>("human");
  const [content, setContent] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = backend();
    const [p, e] = await Promise.all([
      db.from("projects").select("id, title, created_at, is_public, public_slug").eq("id", id).maybeSingle(),
      db.from("entries").select(ENTRY_COLS).eq("project_id", id).order("seq", { ascending: true }),
    ]);
    if (p.error) return setLoadError(friendlyError(p.error, "Couldn't load this project."));
    if (!p.data) return setLoadError("Project not found, or it isn't yours.");
    if (e.error) return setLoadError(friendlyError(e.error, "Couldn't load the entries."));
    setProject(p.data as Project);
    setEntries(e.data as Entry[]);
  }, [id]);

  const loadChain = useCallback(async (): Promise<ChainEntry[]> => {
    const { data, error } = await backend()
      .from("entries")
      .select("seq, content, created_at, content_hash, prev_hash, chain_hash")
      .eq("project_id", id)
      .order("seq", { ascending: true });
    if (error) throw new Error(friendlyError(error, "Couldn't load the entries."));
    return data as ChainEntry[];
  }, [id]);

  useEffect(() => {
    if (session.status === "signed-out") router.replace("/signin");
    // load() only sets state after awaiting the backend, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (session.status === "signed-in") load();
  }, [session.status, router, load]);

  async function addEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setBusy(true);
    setFormError(null);
    const { data, error } = await backend()
      .from("entries")
      .insert({ project_id: id, entry_type: entryType, source_label: source, content, note: note.trim() || null })
      .select(ENTRY_COLS)
      .single();
    setBusy(false);
    if (error) return setFormError(friendlyError(error, "Couldn't add the entry."));
    setEntries((prev) => [...(prev ?? []), data as Entry]);
    setContent("");
    setNote("");
  }

  if (session.status === "loading" || session.status === "signed-out") {
    return <p className="p-8 text-center opacity-60">Checking sign-in…</p>;
  }
  if (session.status === "error") {
    return <p className="p-8 text-center text-red-600">Couldn&apos;t check sign-in: {session.message}</p>;
  }

  const field =
    "w-full rounded-md border border-black/20 bg-transparent px-3 py-2 outline-none focus:border-black/60 dark:border-white/25 dark:focus:border-white/60";
  const tabBtn = (t: "entries" | "timeline", label: string) => (
    <button
      type="button"
      onClick={() => setTab(t)}
      className={`border-b-2 px-3 py-2 text-sm font-medium ${tab === t ? "border-foreground" : "border-transparent opacity-60 hover:opacity-100"}`}
    >
      {label}
    </button>
  );

  return (
    <>
      <Header email={session.user.email} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <Link href="/projects" className="text-sm opacity-70 hover:underline">
          ← All projects
        </Link>

        {loadError ? (
          <p role="alert" className="mt-6 rounded-md bg-red-500/10 px-3 py-2 text-red-700 dark:text-red-300">
            {loadError}
          </p>
        ) : !project || !entries ? (
          <p className="mt-6 opacity-60">Loading…</p>
        ) : (
          <>
            <h1 className="mt-2 mb-1 text-2xl font-semibold break-words">{project.title}</h1>
            <p className="mb-6 text-sm opacity-60">
              {entries.length} {entries.length === 1 ? "entry" : "entries"} · append-only, hash-chained
            </p>

            <PublishControls project={project} onChange={setProject} />

            <div className="mb-6">
              <VerifyChain load={loadChain} />
            </div>

            <div className="mb-6 flex gap-2 border-b border-black/10 dark:border-white/15">
              {tabBtn("entries", "Entries")}
              {tabBtn("timeline", "Timeline")}
            </div>

            {tab === "timeline" ? (
              <Timeline entries={entries} />
            ) : (
              <>
                <section className="mb-10 space-y-6">
                  {entries.length === 0 && <p className="opacity-60">No entries yet. Add your first one below.</p>}
                  {entries.map((en) => (
                    <article key={en.id} className="rounded-md border border-black/10 p-4 dark:border-white/15">
                      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-mono font-semibold">#{en.seq}</span>
                        <span className="rounded bg-black/5 px-2 py-0.5 dark:bg-white/10">{entryTypeLabel(en.entry_type)}</span>
                        <SourceBadge value={en.source_label} />
                      </div>
                      <p className="whitespace-pre-wrap break-words">{en.content}</p>
                      {en.note && <p className="mt-2 text-sm italic opacity-75 whitespace-pre-wrap">Note: {en.note}</p>}
                      <div className="mt-3 space-y-1 border-t border-black/10 pt-3 text-xs dark:border-white/15">
                        <div>
                          <span className="opacity-60">Logged </span>
                          <span className="font-mono">{formatUtc(en.created_at)}</span>
                          <span className="opacity-60"> · local {new Date(en.created_at).toLocaleString()}</span>
                        </div>
                        <div><Hash label="content" value={en.content_hash} /></div>
                        <div><Hash label="chain" value={en.chain_hash} /></div>
                      </div>
                    </article>
                  ))}
                </section>

                <section className="rounded-md border border-black/10 p-4 dark:border-white/15">
                  <h2 className="mb-4 text-lg font-medium">Add an entry</h2>
                  <form onSubmit={addEntry} className="flex flex-col gap-4">
                    <label className="flex flex-col gap-1 text-sm">
                      Entry type
                      <select value={entryType} onChange={(e) => setEntryType(e.target.value)} className={field}>
                        {ENTRY_TYPES.map((t) => (
                          <option key={t.value} value={t.value} className="text-black">
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <fieldset className="flex flex-col gap-1 text-sm">
                      <legend className="mb-1">Source</legend>
                      <div className="flex flex-col gap-1 sm:flex-row sm:gap-4">
                        {SOURCE_LABELS.map((s) => (
                          <label key={s.value} className="flex items-center gap-2">
                            <input type="radio" name="source" value={s.value} checked={source === s.value} onChange={() => setSource(s.value)} />
                            {s.label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <label className="flex flex-col gap-1 text-sm">
                      Content
                      <textarea
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        required
                        rows={8}
                        placeholder="Lyrics, a prompt, an edit description…"
                        className={`${field} font-mono`}
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                      Note (optional)
                      <input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        maxLength={2000}
                        placeholder="e.g. rewrote chorus to add personal story"
                        className={field}
                      />
                    </label>
                    {formError && (
                      <p role="alert" className="rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
                        {formError}
                      </p>
                    )}
                    <button type="submit" disabled={busy} className="self-start rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50">
                      {busy ? "Logging…" : "Log entry"}
                    </button>
                    <p className="text-xs opacity-60">Entries can&apos;t be edited or deleted. The server sets the timestamp and hashes.</p>
                  </form>
                </section>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
