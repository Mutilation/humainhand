"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DownloadJson } from "@/components/DownloadJson";
import { HashTable } from "@/components/HashTable";
import { PrintQr } from "@/components/PrintQr";
import { ProofSummary } from "@/components/ProofSummary";
import { SourceBadge } from "@/components/SourceBadge";
import { Timeline, type TimelineEntry } from "@/components/Timeline";
import { VerifyBadge } from "@/components/VerifyBadge";
import { VerifyChain } from "@/components/VerifyChain";
import { publicBackend } from "@/lib/backend";
import type { ChainEntry } from "@/lib/chain";

type PublicProject = { public_slug: string; title: string; created_at: string };
const ENTRY_COLS =
  "seq, entry_type, source_label, content, note, created_at, content_hash, prev_hash, chain_hash, tool, frame_links";
const SLUG_RE = /^[0-9a-f]{12}$/;

function NotAvailable() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <p className="text-5xl font-semibold opacity-30">404</p>
      <h1 className="text-xl font-medium">This proof page isn&apos;t available</h1>
      <p className="text-sm opacity-70">
        The link may be mistyped, or the owner has unpublished this proof. Only published projects can be viewed
        without signing in.
      </p>
      <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
        <Link href="/" className="underline">
          HumAInHand home
        </Link>
        <Link href="/verify" className="underline">
          Verify a JSON file
        </Link>
      </p>
    </main>
  );
}

export default function ProofPage() {
  const { slug } = useParams<{ slug: string }>();
  const valid = SLUG_RE.test(slug ?? "");
  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "missing" }
    | { status: "error"; message: string }
    | { status: "ready"; project: PublicProject; entries: TimelineEntry[] }
  >({ status: "loading" });

  const loadEntries = useCallback(async () => {
    const { data, error } = await publicBackend()
      .from("public_entries")
      .select(ENTRY_COLS)
      .eq("public_slug", slug)
      .order("seq", { ascending: true });
    if (error) throw new Error("Couldn't load the entries. Please try again.");
    return data as TimelineEntry[];
  }, [slug]);

  useEffect(() => {
    if (!valid) return;
    (async () => {
      try {
        const { data, error } = await publicBackend()
          .from("public_projects")
          .select("public_slug, title, created_at")
          .eq("public_slug", slug)
          .maybeSingle();
        if (error) return setState({ status: "error", message: "Couldn't load this proof page. Please try again." });
        if (!data) return setState({ status: "missing" });
        setState({ status: "ready", project: data as PublicProject, entries: await loadEntries() });
      } catch (e) {
        setState({ status: "error", message: e instanceof Error ? e.message : "Couldn't load this proof page." });
      }
    })();
  }, [slug, valid, loadEntries]);

  const readyTitle = state.status === "ready" ? state.project.title : null;
  useEffect(() => {
    if (readyTitle) document.title = `${readyTitle} · Proof of creative process · HumAInHand`;
  }, [readyTitle]);

  if (!valid || state.status === "missing") return <NotAvailable />;
  if (state.status === "loading") return <p className="p-8 text-center opacity-60">Loading proof page…</p>;
  if (state.status === "error") return <p role="alert" className="p-8 text-center text-red-600">{state.message}</p>;

  const { project, entries } = state;
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/p/${project.public_slug}` : `/p/${project.public_slug}`;

  return (
    <main className="proof mx-auto w-full max-w-4xl flex-1 px-4 py-8">
      <header className="mb-6 border-b border-black/10 pb-4 dark:border-white/15">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight">
              <Link href="/" className="hover:underline">HumAInHand</Link>
              <span className="opacity-50"> · Proof of creative process</span>
            </p>
            <h1 className="mt-1 text-3xl font-semibold break-words">{project.title}</h1>
            <p className="mt-1 text-sm opacity-70">Project created {new Date(project.created_at).toLocaleDateString(undefined, { dateStyle: "long" })}</p>
          </div>
          <PrintQr url={shareUrl} />
        </div>
        <div className="mt-4 flex flex-wrap items-start gap-3 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-md border border-black/20 px-4 py-2 text-sm font-medium hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10"
          >
            Download / Print PDF
          </button>
          <DownloadJson slug={project.public_slug} />
        </div>
      </header>

      <div className="mb-4">
        <VerifyBadge load={loadEntries as () => Promise<ChainEntry[]>} shareUrl={shareUrl} />
      </div>

      <ProofSummary entries={entries} />

      <p className="mb-6 flex flex-wrap items-center gap-2 text-xs opacity-80">
        Source labels: <SourceBadge value="human" /> <SourceBadge value="ai_starting_point" /> <SourceBadge value="mixed" />
      </p>

      <h2 className="mb-4 text-xl font-semibold">Timeline</h2>
      <Timeline entries={entries} />

      <h2 className="mt-10 mb-3 text-xl font-semibold">Hash chain</h2>
      <HashTable entries={entries} />
      <div className="mt-4">
        <VerifyChain load={loadEntries as () => Promise<ChainEntry[]>} label="Check again" />
      </div>

      <p className="mt-8 text-xs opacity-60">
        HumAInHand records what was logged and when, using server timestamps and a hash chain. It does not by itself
        prove who wrote the content.
      </p>

      <footer className="print-footer mt-6 hidden border-t pt-2 text-xs print:block">
        {shareUrl} · Generated by HumAInHand
      </footer>
    </main>
  );
}
