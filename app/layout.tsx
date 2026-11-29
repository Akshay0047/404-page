import type { Metadata } from "next";
import { Archivo_Narrow, IBM_Plex_Mono } from "next/font/google";
import { AntennaPing } from "./components/AntennaPing";
import { CursorField } from "./components/CursorField";
import { PageGlitch } from "./components/PageGlitch";
import { SignalField } from "./components/SignalField";
import { SoundProvider } from "./components/SoundProvider";
import "./globals.css";

const display = Archivo_Narrow({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-display",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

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
    <html lang="en" className={`${display.variable} ${mono.variable} h-full`}>
      <body className={`${display.className} min-h-full`}>
        <SoundProvider>
          <SignalField />
          <div className="page-layer">{children}</div>
          <AntennaPing />
          <CursorField />
          <PageGlitch />
        </SoundProvider>
      </body>
    </html>
  );
}