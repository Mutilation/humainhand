"use client";

import Link from "next/link";
import { useState } from "react";
import { publicBackend } from "@/lib/backend";
import { buildProofExport, exportFilename, type ExportEntry } from "@/lib/proofExport";

const COLS =
  "seq, entry_type, source_label, tool, content, note, frame_links, created_at, content_hash, prev_hash, chain_hash";

/**
 * Downloads a published project's chain as JSON. Reads only through the signed-out public views
 * (public_projects / public_entries), so an unpublished project can't be exported, even by its owner.
 */
export function DownloadJson({ slug, showHint = true }: { slug: string; showHint?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const db = publicBackend();
      const p = await db.from("public_projects").select("public_slug, title, created_at").eq("public_slug", slug).maybeSingle();
      if (p.error) throw new Error("Couldn't load this proof. Please try again.");
      if (!p.data) throw new Error("This project isn't published, so there's nothing to export.");
      const e = await db.from("public_entries").select(COLS).eq("public_slug", slug).order("seq", { ascending: true });
      if (e.error) throw new Error("Couldn't load the entries. Please try again.");
      const project = p.data as { public_slug: string; title: string; created_at: string };
      const json = buildProofExport(project, e.data as ExportEntry[], window.location.origin);
      const blob = new Blob([JSON.stringify(json, null, 2) + "\n"], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = exportFilename(project.title, project.public_slug);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't make the file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1 print:hidden">
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className="self-start rounded-md border border-black/20 px-4 py-2 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/25 dark:hover:bg-white/10"
      >
        {busy ? "Preparing…" : "Download JSON"}
      </button>
      {showHint && (
        <p className="text-xs opacity-70">
          Download the JSON and{" "}
          <Link href="/verify" className="underline">
            check it yourself
          </Link>
          .
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
