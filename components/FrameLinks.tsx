"use client";

import { useState } from "react";
import { frameLinksOf } from "@/lib/frames";

function Frame({ url, n }: { url: string; n: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      referrerPolicy="no-referrer"
      className="block max-w-[240px] print:hidden"
      title={url}
    >
      {failed ? (
        <span className="inline-block rounded border border-black/20 px-2 py-1 text-xs underline dark:border-white/25">
          Frame link {n}
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- external, user-provided links; no image optimizer
        <img
          src={url}
          alt={`Frame ${n}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-auto max-h-40 w-auto max-w-[240px] rounded border border-black/10 object-contain dark:border-white/15"
        />
      )}
    </a>
  );
}

/** Thumbnails on screen (text fallback if an image fails); plain URLs in print. */
export function FrameLinks({ value }: { value: string | null | undefined }) {
  const links = frameLinksOf(value);
  if (!links.length) return null;
  return (
    <div className="frames mt-2">
      <div className="flex flex-wrap gap-2">
        {links.map((u, i) => (
          <Frame key={u + i} url={u} n={i + 1} />
        ))}
      </div>
      <ul className="hidden text-[8pt] break-all print:block">
        {links.map((u, i) => (
          <li key={i}>Frame {i + 1}: {u}</li>
        ))}
      </ul>
      <p className="mt-1 text-[11px] opacity-60 print:hidden">Frame links: logged once, not part of the hash.</p>
    </div>
  );
}

export function ToolTag({ tool }: { tool: string | null | undefined }) {
  if (!tool) return null;
  return (
    <span className="rounded-full border border-black/20 px-2 py-0.5 text-xs dark:border-white/25" title="Tool used">
      🛠 {tool}
    </span>
  );
}
