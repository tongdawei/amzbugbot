import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CazaPrecio MX — Compara Amazon MX y Mercado Libre + Cupones Verificados",
  description:
    "Encuentra cupones exclusivos de liquidación, compara precios reales en Amazon México y Mercado Libre y verifica historial de precios.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
