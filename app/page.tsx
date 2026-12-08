import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">HumAInHand</h1>
      <p className="text-lg opacity-80">A tamper-evident journal of your creative process.</p>
      <p className="max-w-md text-sm opacity-60">
        Log lyric drafts, revisions, video prompts and edits. Every entry gets a server timestamp, a SHA-256 hash and
        a place in your project&apos;s hash chain. Entries can&apos;t be edited or deleted.
      </p>
      <div className="flex gap-3">
        <Link href="/signin" className="rounded-md border border-black/20 px-5 py-2.5 font-medium hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10">
          Sign in
        </Link>
        <Link href="/signup" className="rounded-md bg-foreground px-5 py-2.5 font-medium text-background">
          Sign up
        </Link>
      </div>
    </main>
  );
}
