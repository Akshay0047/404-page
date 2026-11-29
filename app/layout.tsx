import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dead Air at 04:04",
  description:
    "A missing URL is a radio station that went silent at 04:04. HaX.baby 404 hackathon entry.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}