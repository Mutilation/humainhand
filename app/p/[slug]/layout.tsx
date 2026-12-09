import type { Metadata } from "next";

const description =
  "A read-only proof of a creative process: every draft and edit with server timestamps and a SHA-256 hash chain you can check in your browser.";

export const metadata: Metadata = {
  title: "Proof of creative process",
  description,
  openGraph: { title: "Proof of creative process · HumAInHand", description, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: "Proof of creative process · HumAInHand", description, images: ["/og.png"] },
};

export default function ProofLayout({ children }: { children: React.ReactNode }) {
  return children;
}