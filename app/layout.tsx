import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Script from "next/script";
import { ToastProvider } from "@/components/ui/Toast";
import { RestrizioneSoloWallboxA2C } from "@/components/auth/RestrizioneSoloWallboxA2C";

// Font nel progetto (non scaricati da Google a ogni build: il download
// ogni tanto falliva e faceva fallire il deploy). Variabili, sottoinsieme
// latin (lettere accentate ed € comprese), licenza OFL in app/fonts/.
const montserrat = localFont({
  src: "./fonts/montserrat-latin-wght-normal.woff2",
  variable: "--font-montserrat",
  weight: "100 900",
  display: "swap",
});

const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Cantivo",
  description: "Il gestionale che lavora quanto te. Timbrature, rapporti, SAL e computi metrici gestiti dall'AI.",
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: "/cantivo-logo.png", type: "image/png" },
    ],
    apple: "/cantivo-logo.png",
    shortcut: "/cantivo-logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="it"
      className={`${montserrat.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans overflow-x-hidden">
        <ToastProvider>
          <RestrizioneSoloWallboxA2C />
          {children}
        </ToastProvider>
        <Script
          src="https://embeds.iubenda.com/widgets/c376aaf4-4c91-4945-b867-9c5e1fb8215a.js"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
