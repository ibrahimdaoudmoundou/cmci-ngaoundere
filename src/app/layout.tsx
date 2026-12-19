import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Libre_Baskerville } from "next/font/google";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import Providers from "@/components/Providers";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

// Mêmes familles que le site mondial de la CMCI : Libre Baskerville (titres) et IBM Plex Sans (texte).
const display = Libre_Baskerville({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-display", display: "swap" });
const text = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-text", display: "swap" });

export const metadata: Metadata = {
  title: { default: "CMCI Ngaoundéré", template: "%s · CMCI Ngaoundéré" },
  description:
    "Communauté Missionnaire Chrétienne Internationale à Ngaoundéré : pasteurs, centres de quartier, programme, librairie et rendez-vous en ligne.",
  icons: { icon: [{ url: "/icon-32.png", sizes: "32x32" }, { url: "/icon-192.png", sizes: "192x192" }], apple: "/icon-180.png" },
  openGraph: { images: ["/logo-badge.png"] },
};
export const viewport: Viewport = { themeColor: "#0F1B3E", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${display.variable} ${text.variable}`}>
      <body className="flex min-h-screen flex-col">
        <Providers>
          <Header />
          <div className="flex-1">{children}</div>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
