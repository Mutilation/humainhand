import type { Metadata } from "next";

export const metadata: Metadata = { title: "Your projects", robots: { index: false } };

export default function ProjectsLayout({ children }: { children: React.ReactNode }) {
  return children;
}