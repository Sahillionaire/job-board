import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = { title: "Job Board", description: "Tech jobs in Australia", robots: { index: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <body>
        <header>
          <Link href="/" className="brand">Job Board</Link>
          <nav>
            <Link href="/">Jobs</Link>
            <Link href="/companies">Companies</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
