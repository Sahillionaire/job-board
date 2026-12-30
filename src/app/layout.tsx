import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = { title: "Job Board", description: "Tech jobs in Australia", robots: { index: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <body className="bg-page text-ink">
        <header className="flex items-baseline gap-6 border-b border-line px-6 py-4">
          <Link href="/" className="font-bold">Job Board</Link>
          <nav className="flex gap-4">
            <Link href="/" className="hover:text-accent">Jobs</Link>
            <Link href="/companies" className="hover:text-accent">Companies</Link>
          </nav>
        </header>
        <main className="mx-auto max-w-4xl px-4 pt-6 pb-16">{children}</main>
      </body>
    </html>
  );
}
