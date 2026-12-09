import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DESCRIPTION =
  "A tamper-evident journal of your creative process: drafts, revisions, prompts and edits with server timestamps and a SHA-256 hash chain.";

export const metadata: Metadata = {
  // Amplify sets AMPLIFY_APP_URL at build time (the environment's own URL), so preview cards point at preview.
  metadataBase: new URL(process.env.AMPLIFY_APP_URL || "https://humainhand.amplify.app"),
  title: { default: "HumAInHand: a tamper-evident creative journal", template: "%s · HumAInHand" },
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "HumAInHand",
    title: "HumAInHand: a tamper-evident creative journal",
    description: DESCRIPTION,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "HumAInHand: a tamper-evident journal of your creative process" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "HumAInHand: a tamper-evident creative journal",
    description: DESCRIPTION,
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
