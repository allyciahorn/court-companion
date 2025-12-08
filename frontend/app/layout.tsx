import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Court Companion",
  description:
    "Court Companion helps people understand court papers and prepare plain-language responses. This tool is general information only, not legal advice.",
};

const navItems = [
  { href: "/", label: "Dashboard" },
  { href: "/upload", label: "Upload Document" },
  { href: "/draft", label: "Draft Document" },
];

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <div className="min-h-screen flex flex-col">
          {/* Top nav */}
          <header className="border-b border-emerald-900/10 bg-emerald-900 text-emerald-50">
            <div className="mx-auto max-w-6xl flex items-center justify-between px-4 py-3 lg:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-700/80 shadow-sm">
                  <span className="text-sm font-semibold tracking-tight">
                    CC
                  </span>
                </div>
                <div>
                  <div className="text-sm font-semibold tracking-wide uppercase">
                    Court Companion
                  </div>
                  <p className="text-xs text-emerald-100/80">
                    A community-built tool to help you understand and stay on track with civil court papers.
                  </p>
                </div>
              </div>

              <nav className="hidden md:flex items-center gap-6 text-sm">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="font-medium text-emerald-100/90 hover:text-white transition-colors"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>
          </header>

          {/* Subheader disclaimer strip */}
          <div className="border-b border-emerald-900/10 bg-emerald-50">
            <div className="mx-auto max-w-6xl px-4 py-2 text-xs text-emerald-900/80 lg:px-6">
              <span className="font-semibold">Important:</span>{" "}
              Court Companion is a self-help tool for general information only. It
              is <span className="font-semibold">not</span> legal advice and does
              not replace a lawyer. Always check your local court rules.
            </div>
          </div>

          {/* Main content */}
          <main className="flex-1">
            <div className="mx-auto max-w-6xl px-4 py-6 lg:px-6 lg:py-8">
              {children}
            </div>
          </main>

          {/* Footer */}
          <footer className="border-t border-slate-200 bg-white">
            <div className="mx-auto max-w-6xl px-4 py-4 text-xs text-slate-500 lg:px-6">
              © {new Date().getFullYear()} Court Companion. This project is not
              affiliated with the courts. If you can, consider
              contacting an attorney for advice specific to your
              situation.
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
