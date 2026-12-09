"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DownloadJson } from "@/components/DownloadJson";
import { FrameLinks, ToolTag } from "@/components/FrameLinks";
import { Header } from "@/components/Header";
import { Hash } from "@/components/Hash";
import { QuickLog, ENTRY_COLS, type LoggedEntry } from "@/components/QuickLog";
import { SourceBadge } from "@/components/SourceBadge";
import { Timeline } from "@/components/Timeline";
import { VerifyBadge } from "@/components/VerifyBadge";
import { VerifyChain } from "@/components/VerifyChain";
import { backend, friendlyError } from "@/lib/backend";
import type { ChainEntry } from "@/lib/chain";
import { entryTypeLabel } from "@/lib/labels";
import { formatPT, formatUtc, sinceLabel } from "@/lib/time";
import { useSession } from "@/lib/useSession";

type Project = { id: string; title: string; created_at: string; is_public: boolean; public_slug: string | null };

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
      {project.is_public && project.public_slug && (
        <div className="mt-3">
          <DownloadJson slug={project.public_slug} />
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
  const [entries, setEntries] = useState<LoggedEntry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<"entries" | "timeline">("entries");
  const [checkKey, setCheckKey] = useState(0);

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
    setEntries(e.data as LoggedEntry[]);
  }, [id]);

  const loadChain = useCallback(async (): Promise<ChainEntry[]> => {
    const { data, error } = await backend()
      .from("entries")
      .select("seq, content, created_at, content_hash, prev_hash, chain_hash")
      .eq("project_id", id)
      .order("seq", { ascending: true });
    if (error) throw new Error(friendlyError(error, "Couldn't load the entries."));
    return data as ChainEntry[];
    // checkKey: re-run the badge after each new entry
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, checkKey]);

  useEffect(() => {
    if (session.status === "signed-out") router.replace("/signin");
    // load() only sets state after awaiting the backend, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (session.status === "signed-in") load();
  }, [session.status, router, load]);

  if (session.status === "loading" || session.status === "signed-out") {
    return <p className="p-8 text-center opacity-60">Checking sign-in…</p>;
  }
  if (session.status === "error") {
    return <p className="p-8 text-center text-red-600">Couldn&apos;t check sign-in: {session.message}</p>;
  }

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
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">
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
            <p className="mb-4 text-sm opacity-60">
              {entries.length} {entries.length === 1 ? "entry" : "entries"} · append-only, hash-chained
              {entries.length > 0 && <> · last logged {formatPT(entries[entries.length - 1].created_at)}</>}
            </p>

            <QuickLog
              projectId={project.id}
              onLogged={(row) => {
                setEntries((prev) => [...(prev ?? []), row]);
                setCheckKey((k) => k + 1);
              }}
            />

            <div className="mb-6 flex flex-wrap items-center gap-3">
              <VerifyBadge load={loadChain} />
            </div>

            <PublishControls project={project} onChange={setProject} />

            <div className="mb-6 flex gap-2 border-b border-black/10 dark:border-white/15">
              {tabBtn("entries", "Entries")}
              {tabBtn("timeline", "Timeline")}
            </div>

            {tab === "timeline" ? (
              <Timeline entries={entries} />
            ) : (
              <section className="mb-10 space-y-6">
                {entries.length === 0 && <p className="opacity-60">No entries yet. Tap “+ Log a step” to add the first one.</p>}
                {entries.map((en, i) => (
                  <article key={en.id} className="rounded-md border border-black/10 p-4 dark:border-white/15">
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-mono font-semibold">#{en.seq}</span>
                      <span className="rounded bg-black/5 px-2 py-0.5 font-medium dark:bg-white/10">{entryTypeLabel(en.entry_type)}</span>
                      <SourceBadge value={en.source_label} />
                      <ToolTag tool={en.tool} />
                    </div>
                    <p className="mb-2 text-xs opacity-80">
                      <time dateTime={en.created_at} title={formatUtc(en.created_at)}>
                        {formatPT(en.created_at)}
                      </time>
                      {i > 0 && <span> · {sinceLabel(entries[i - 1].created_at, en.created_at)} since #{entries[i - 1].seq}</span>}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{en.content}</p>
                    {en.note && <p className="mt-2 text-sm italic opacity-75 whitespace-pre-wrap">Note: {en.note}</p>}
                    <FrameLinks value={en.frame_links} />
                    <div className="mt-3 space-y-1 border-t border-black/10 pt-3 text-xs dark:border-white/15">
                      <div><Hash label="content" value={en.content_hash} /></div>
                      <div><Hash label="chain" value={en.chain_hash} /></div>
                    </div>
                  </article>
                ))}
              </section>
            )}

            <div className="mt-8 print:hidden">
              <VerifyChain load={loadChain} label="Check again" />
            </div>
          </>
        )}
      </main>
    </>
  );
}
