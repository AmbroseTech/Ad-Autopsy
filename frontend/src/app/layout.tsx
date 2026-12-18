import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AdAutopsy — Advertising Intelligence & Creative Optimization",
  description:
    "Find out why your ads work, why they fail, and how to make them better with evidence-backed creative diagnostics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0b0f19] text-slate-50 antialiased">
        {children}
      </body>
    </html>
  );
}
