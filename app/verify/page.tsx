import type { Metadata } from "next";
import Link from "next/link";
import { VerifyTool } from "@/components/VerifyTool";
import { DISCLAIMER, HASH_RECIPE } from "@/lib/proofExport";

export const metadata: Metadata = {
  title: "Verify a proof · HumAInHand",
  description: "Check a HumAInHand JSON export in your browser. Nothing is uploaded.",
};

export default function VerifyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <p className="text-sm font-semibold tracking-tight">
        <Link href="/" className="hover:underline">
          HumAInHand
        </Link>
      </p>
      <h1 className="mt-1 mb-2 text-3xl font-semibold">Verify a proof</h1>
      <p className="mb-6 text-sm opacity-80">
        Load a JSON file from a proof page&apos;s “Download JSON” button. This page recomputes every SHA-256 hash in
        your browser and tells you whether the chain is intact. Nothing is uploaded.
      </p>

      <VerifyTool />

      <details className="mt-8 text-sm">
        <summary className="cursor-pointer font-medium">The hash recipe (check it with any SHA-256 tool)</summary>
        <pre className="mt-2 overflow-x-auto rounded-md bg-black/5 p-3 text-xs whitespace-pre-wrap dark:bg-white/10">{HASH_RECIPE}</pre>
      </details>

      <p className="mt-8 text-xs opacity-60">{DISCLAIMER}</p>
    </main>
  );
}
