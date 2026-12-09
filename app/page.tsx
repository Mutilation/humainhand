import Link from "next/link";
import { LandingActions, SignInLink } from "@/components/LandingActions";
import { DISCLAIMER } from "@/lib/proofExport";

const REPO_URL = "https://github.com/Mutilation/humainhand";

const steps = [
  {
    title: "Log each step.",
    body: "Paste a draft, pick the type (lyric, video prompt, video edit, note) and label it honestly: My own writing, AI-generated starting point, or Mixed.",
  },
  {
    title: "See the changes.",
    body: "A diff timeline shows how each version changed from the one before, including how the AI starting draft became the final.",
  },
  {
    title: "Share the proof.",
    body: "Publish a read-only proof page anyone can open, check and print as a PDF, with no sign-in.",
  },
];

export default function Home() {
  return (
    <>
      <nav aria-label="Account" className="mx-auto flex w-full max-w-3xl justify-end px-4 py-3 text-sm">
        <SignInLink />
      </nav>

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 pb-16">
        <section className="flex flex-col items-center gap-5 pt-8 pb-14 text-center sm:pt-14">
          <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">HumAInHand</h1>
          <p className="text-lg opacity-80 sm:text-xl">A tamper-evident journal of your creative process.</p>
          <LandingActions />
        </section>

        <section className="mb-10">
          <h2 className="mb-2 text-xl font-semibold">The problem</h2>
          <p className="leading-relaxed opacity-90">
            I&apos;m Cody, an independent musician. I write my own lyrics, often starting from an AI draft and rewriting
            it until it&apos;s mine. But more and more, songs that use AI tools are being flagged as &ldquo;fully
            AI-generated&rdquo;, and that can cost creators royalties. I had no easy way to show the human work behind a
            song.
          </p>
        </section>

        <section className="mb-10">
          <h2 className="mb-2 text-xl font-semibold">What it does</h2>
          <p className="leading-relaxed opacity-90">
            HumAInHand is a creative journal. I log each draft, revision, video prompt and edit as I work. The server
            stamps every entry with the time and a SHA-256 fingerprint, and chains it to the entry before it, so the
            history can&apos;t be quietly changed or backdated.
          </p>
        </section>

        <section className="mb-10">
          <h2 className="mb-3 text-xl font-semibold">How it works</h2>
          <ol className="space-y-3">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground text-sm font-semibold text-background"
                >
                  {i + 1}
                </span>
                <p className="leading-relaxed opacity-90">
                  <strong className="font-semibold">{s.title}</strong> {s.body}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mb-10">
          <h2 className="mb-2 text-xl font-semibold">Honest labels</h2>
          <p className="leading-relaxed opacity-90">
            I don&apos;t hide that I use AI. I label AI drafts as AI. What I want to show is the human work: the
            rewrites, the choices and the edits, with dates.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold">Built on AWS</h2>
          <p className="leading-relaxed opacity-90">
            Built with the Amplify skill in the AWS Agent Toolkit, on AWS Amplify (Basic plan).
          </p>
        </section>
      </main>

      <footer className="border-t border-black/10 dark:border-white/15">
        <div className="mx-auto flex max-w-2xl flex-col gap-2 px-6 py-6 text-xs opacity-75">
          <p>{DISCLAIMER}</p>
          <p>
            <Link href="/verify" className="underline">
              Verify a JSON file
            </Link>{" "}
            · Download the JSON from any proof page and check it yourself.
          </p>
          <p>
            Built for the AWS Amplify Your Ideas hackathon: #personal-expression ·{" "}
            <a href={REPO_URL} className="underline" rel="noopener">
              GitHub
            </a>
          </p>
        </div>
      </footer>
    </>
  );
}
