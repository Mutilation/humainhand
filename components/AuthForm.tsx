"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { backend, friendlyError } from "@/lib/backend";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already signed in? Go straight to the projects list.
  useEffect(() => {
    (async () => {
      try {
        const { data } = await backend().auth.getSession();
        if (data?.session?.user) router.replace("/projects");
      } catch {
        // Not connected or offline: the form stays usable and submit shows the error.
      }
    })();
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const auth = backend().auth;
      const result =
        mode === "sign-up"
          ? await auth.signUp.email({ email, password, name: name || email.split("@")[0] })
          : await auth.signIn.email({ email, password });
      if (result.error) {
        setError(friendlyError(result.error, result.error.message || "Couldn't complete that. Please try again."));
        return;
      }
      if (mode === "sign-up" && !result.data?.session) {
        // Only happens if email verification is turned on.
        const signIn = await auth.signIn.email({ email, password });
        if (signIn.error) {
          setError("Account created. Check your email to verify it, then sign in.");
          return;
        }
      }
      router.push("/projects");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const isSignUp = mode === "sign-up";
  const input =
    "w-full rounded-md border border-black/20 bg-transparent px-3 py-2 outline-none focus:border-black/60 dark:border-white/25 dark:focus:border-white/60";

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-12">
      <Link href="/" className="mb-8 text-center text-2xl font-semibold tracking-tight">
        HumAInHand
      </Link>
      <h1 className="mb-4 text-xl font-medium">{isSignUp ? "Create your account" : "Sign in"}</h1>
      <form onSubmit={submit} className="flex flex-col gap-3">
        {isSignUp && (
          <label className="flex flex-col gap-1 text-sm">
            Name (optional)
            <input className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm">
          Email
          <input
            className={input}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Password {isSignUp && <span className="opacity-60">(at least 8 characters)</span>}
          <input
            className={input}
            type="password"
            required
            minLength={isSignUp ? 8 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isSignUp ? "new-password" : "current-password"}
          />
        </label>
        {error && (
          <p role="alert" className="rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="mt-2 rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50"
        >
          {busy ? "Please wait…" : isSignUp ? "Sign up" : "Sign in"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm opacity-80">
        {isSignUp ? (
          <>
            Already have an account? <Link className="underline" href="/signin">Sign in</Link>
          </>
        ) : (
          <>
            New here? <Link className="underline" href="/signup">Create an account</Link>
          </>
        )}
      </p>
    </main>
  );
}
