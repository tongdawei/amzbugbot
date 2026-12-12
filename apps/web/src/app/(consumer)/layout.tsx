import Link from "next/link";

export default function ConsumerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-16 sm:pb-0">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 font-extrabold text-slate-900 text-lg">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white text-sm font-black">
              %
            </span>
            <span>
              CazaPrecio <span className="text-emerald-600">MX</span>
            </span>
          </Link>

          <nav className="hidden sm:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <Link href="/" className="hover:text-emerald-600 transition-colors">
              Ofertas hoy
            </Link>
            <Link href="/buscar" className="hover:text-emerald-600 transition-colors">
              Comparar tiendas
            </Link>
            <Link href="/verificar" className="hover:text-emerald-600 transition-colors">
              ¿Descuento real?
            </Link>
            <a
              href="#whatsapp-canal"
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
            >
              📲 Alertas WhatsApp
            </a>
          </nav>

          <a
            href="#whatsapp-canal"
            className="sm:hidden inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
          >
            📲 Alertas
          </a>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-4 sm:py-6">{children}</main>

      <footer className="border-t border-slate-200 bg-white py-6 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026 CazaPrecio MX — Precios verificados en pesos mexicanos (MXN).</span>
          <span>
            Participamos en programas de afiliados de Amazon México y Mercado Libre. Los precios y MSI dependen de cada tienda.
          </span>
        </div>
      </footer>

      {/* Mobile-first Bottom Navigation Bar (Mexican smartphone thumb-friendly UX) */}
      <nav
        aria-label="Navegación móvil"
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur grid grid-cols-4 h-14 text-[11px] font-semibold text-slate-600"
      >
        <Link href="/" className="flex flex-col items-center justify-center gap-0.5 hover:text-emerald-600">
          <span className="text-base leading-none">🔥</span>
          <span>Ofertas</span>
        </Link>
        <Link href="/buscar" className="flex flex-col items-center justify-center gap-0.5 hover:text-emerald-600">
          <span className="text-base leading-none">⚖️</span>
          <span>Comparar</span>
        </Link>
        <Link href="/verificar" className="flex flex-col items-center justify-center gap-0.5 hover:text-emerald-600">
          <span className="text-base leading-none">🔍</span>
          <span>Verificar</span>
        </Link>
        <a href="#whatsapp-canal" className="flex flex-col items-center justify-center gap-0.5 text-emerald-700 font-bold">
          <span className="text-base leading-none">📲</span>
          <span>WhatsApp</span>
        </a>
      </nav>
    </div>
  );
}
