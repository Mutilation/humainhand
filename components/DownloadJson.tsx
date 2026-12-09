"use client";

import Link from "next/link";
import { useState } from "react";
import { exportFilename } from "@/lib/proofExport";
import { loadPublicExport } from "@/lib/publicProof";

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
      const json = await loadPublicExport(slug, window.location.origin);
      const blob = new Blob([JSON.stringify(json, null, 2) + "\n"], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = exportFilename(json.project.title, json.project.public_slug);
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
