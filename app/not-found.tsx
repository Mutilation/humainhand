import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <p className="text-5xl font-semibold opacity-30">404</p>
      <h1 className="text-xl font-medium">This page doesn&apos;t exist</h1>
      <p className="text-sm opacity-70">The link may be mistyped or out of date.</p>
      <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
        <Link href="/" className="underline">
          HumAInHand home
        </Link>
        <Link href="/verify" className="underline">
          Verify a proof
        </Link>
      </p>
    </main>
  );
}
