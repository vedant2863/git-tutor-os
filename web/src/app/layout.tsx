import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Git Tutor OS — Foundation Workbench",
  description:
    "Feature-based foundation shell for Git Tutor OS, an interactive Git learning workspace with an optional Ducky-style voice mentor.",
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
