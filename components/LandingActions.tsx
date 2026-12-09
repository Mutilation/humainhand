"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/useSession";

/** Production demo. Preview has its own database, so its seeded copy has another slug. */
const DEMO_SLUG = "8bcf353b434e";
const PREVIEW_DEMO_SLUG = "a2bb4087f1d8";

const primary = "rounded-md bg-foreground px-5 py-2.5 font-medium text-background";
const secondary =
  "rounded-md border border-black/20 px-5 py-2.5 font-medium hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10";

export function LandingActions() {
  const session = useSession();
  const [slug, setSlug] = useState(DEMO_SLUG);
  useEffect(() => {
    // Runs once after hydration; only the preview host differs.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.location.hostname.startsWith("preview-")) setSlug(PREVIEW_DEMO_SLUG);
  }, []);
  const signedIn = session.status === "signed-in";

  return (
    <div className="flex flex-wrap justify-center gap-3">
      <Link href={`/p/${slug}`} className={signedIn ? secondary : primary}>
        See a sample proof
      </Link>
      {signedIn ? (
        <Link href="/projects" className={primary}>
          My projects
        </Link>
      ) : (
        <Link href="/signup" className={secondary}>
          Start a journal
        </Link>
      )}
    </div>
  );
}

export function SignInLink() {
  const session = useSession();
  return session.status === "signed-in" ? (
    <Link href="/projects" className="hover:underline">
      My projects
    </Link>
  ) : (
    <Link href="/signin" className="hover:underline">
      Sign in
    </Link>
  );
}
