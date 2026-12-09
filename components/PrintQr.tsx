"use client";

import qrcode from "qrcode-generator";
import { useMemo } from "react";

/**
 * Print-only QR code linking to the live proof page. Generated in the browser
 * (qrcode-generator, MIT), drawn as inline SVG; no network calls.
 */
export function PrintQr({ url }: { url: string }) {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
      }
    }
    return { size: n + 8, path: d }; // 4-module quiet zone on every side
  }, [url]);

  return (
    <figure className="print-qr hidden shrink-0 flex-col items-center print:flex">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width="2.8cm"
        height="2.8cm"
        shapeRendering="crispEdges"
        role="img"
        aria-label={`QR code: ${url}`}
      >
        <rect width={size} height={size} fill="#fff" />
        <path d={path} fill="#000" />
      </svg>
      <figcaption className="mt-1 w-[3.2cm] text-center text-[7.5pt] leading-tight">Scan to open the live proof page</figcaption>
    </figure>
  );
}
