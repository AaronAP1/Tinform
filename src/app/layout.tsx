import type { Metadata, Viewport } from "next";
import { DM_Sans, Plus_Jakarta_Sans } from "next/font/google";

import { PhoneFrame } from "@/components/app/PhoneFrame";

import "./globals.css";

/** Títulos y preguntas */
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

/** Opciones y UI */
const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Tinform · Encuestas que se deslizan", template: "%s · Tinform" },
  description: "Encuestas académicas en tarjetas: se crean en minutos y se responden deslizando.",
  applicationName: "Tinform",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F4F6" },
    { media: "(prefers-color-scheme: dark)", color: "#121214" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${jakarta.variable} ${dmSans.variable} h-full antialiased`}>
      <body className="h-full overflow-clip bg-canvas font-sans text-ink sm:grid sm:place-items-center sm:app-backdrop">
        <PhoneFrame>{children}</PhoneFrame>
      </body>
    </html>
  );
}
