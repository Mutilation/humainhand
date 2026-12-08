"use client";

import { useState } from "react";

/** First 12 characters on screen (full value on hover or click); the full value in print. */
export function Hash({ value, label }: { value: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="inline-flex min-w-0 gap-2">
      {label && <span className="shrink-0 opacity-60">{label}</span>}
      <button
        type="button"
        title={value}
        onClick={() => setOpen((o) => !o)}
        className="min-w-0 break-all text-left font-mono hover:underline print:hidden"
      >
        {open ? value : `${value.slice(0, 12)}…`}
      </button>
      <span className="hidden break-all font-mono print:inline">{value}</span>
    </span>
  );
}

export function formatUtc(iso: string) {
  return new Date(iso).toISOString().replace("T", " ").replace(/\.(\d{3})Z$/, ".$1 UTC");
}
