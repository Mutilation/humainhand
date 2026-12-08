"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { backend } from "@/lib/backend";

export function Header({ email }: { email?: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await backend().auth.signOut();
    } finally {
      router.push("/");
    }
  }

  return (
    <header className="border-b border-black/10 dark:border-white/15">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/projects" className="font-semibold tracking-tight">
          HumAInHand
        </Link>
        <div className="flex items-center gap-3 text-sm">
          {email && <span className="hidden opacity-70 sm:inline">{email}</span>}
          <button
            onClick={signOut}
            disabled={busy}
            className="rounded-md border border-black/20 px-3 py-1.5 hover:bg-black/5 disabled:opacity-50 dark:border-white/25 dark:hover:bg-white/10"
          >
            {busy ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>
    </header>
  );
}
