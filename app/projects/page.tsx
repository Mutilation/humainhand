"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { backend, friendlyError } from "@/lib/backend";
import { formatPT } from "@/lib/time";
import { useSession } from "@/lib/useSession";

type Project = { id: string; title: string; created_at: string; entryCount?: number; lastLogged?: string | null };

export default function ProjectsPage() {
  const router = useRouter();
  const session = useSession();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = backend();
    const [p, e] = await Promise.all([
      db.from("projects").select("id, title, created_at").order("created_at", { ascending: false }),
      db.from("entries").select("project_id, created_at"),
    ]);
    if (p.error) return setError(friendlyError(p.error, "Couldn't load your projects."));
    const stats = new Map<string, { count: number; last: string }>();
    for (const row of (e.data ?? []) as { project_id: string; created_at: string }[]) {
      const s = stats.get(row.project_id) ?? { count: 0, last: row.created_at };
      s.count++;
      if (row.created_at > s.last) s.last = row.created_at;
      stats.set(row.project_id, s);
    }
    const list = (p.data as Project[]).map((pr) => ({
      ...pr,
      entryCount: stats.get(pr.id)?.count ?? 0,
      lastLogged: stats.get(pr.id)?.last ?? null,
    }));
    // Most recently logged first, so the song in progress is at the top.
    list.sort((a, b) => (b.lastLogged ?? b.created_at).localeCompare(a.lastLogged ?? a.created_at));
    setProjects(list);
  }, []);

  useEffect(() => {
    if (session.status === "signed-out") router.replace("/signin");
    // load() only sets state after awaiting the backend, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (session.status === "signed-in") load();
  }, [session.status, router, load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError(null);
    const { data, error } = await backend().from("projects").insert({ title: title.trim() }).select("id").single();
    setBusy(false);
    if (error) {
      setError(friendlyError(error, "Couldn't create the project."));
      return;
    }
    setTitle("");
    router.push(`/projects/${(data as { id: string }).id}`);
  }

  if (session.status === "loading" || session.status === "signed-out") {
    return <p className="p-8 text-center opacity-60">Checking sign-in…</p>;
  }
  if (session.status === "error") {
    return <p className="p-8 text-center text-red-600">Couldn&apos;t check sign-in: {session.message}</p>;
  }

  return (
    <>
      <Header email={session.user.email} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="mb-6 text-2xl font-semibold">Your projects</h1>

        <form onSubmit={create} className="mb-8 flex flex-col gap-2 sm:flex-row">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New project (a song or video title)"
            maxLength={200}
            required
            className="flex-1 rounded-md border border-black/20 bg-transparent px-3 py-2 outline-none focus:border-black/60 dark:border-white/25 dark:focus:border-white/60"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50"
          >
            {busy ? "Creating…" : "Create project"}
          </button>
        </form>

        {error && (
          <p role="alert" className="mb-4 rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        )}

        {projects === null ? (
          !error && <p className="opacity-60">Loading…</p>
        ) : projects.length === 0 ? (
          <p className="opacity-60">No projects yet. Create one above to start your journal.</p>
        ) : (
          <ul className="divide-y divide-black/10 rounded-md border border-black/10 dark:divide-white/15 dark:border-white/15">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-black/5 dark:hover:bg-white/5">
                  <span className="font-medium">{p.title}</span>
                  <span className="shrink-0 text-right text-xs opacity-70">
                    {p.entryCount ?? 0} {p.entryCount === 1 ? "entry" : "entries"}
                    <br className="sm:hidden" />
                    <span className="hidden sm:inline"> · </span>
                    {p.lastLogged ? `last logged ${formatPT(p.lastLogged)}` : "nothing logged yet"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
