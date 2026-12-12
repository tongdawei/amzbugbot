import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Onest } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const onest = Onest({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CazaPrecio MX — Compara Amazon MX y Mercado Libre + Cupones Verificados",
  description:
    "Encuentra cupones exclusivos de liquidación, compara precios reales en Amazon México y Mercado Libre y verifica historial de precios.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#0A5C43",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" className={`${bricolage.variable} ${onest.variable}`}>
      <body className="min-h-screen font-sans antialiased bg-paper text-ink">{children}</body>
    </html>
  );
}
