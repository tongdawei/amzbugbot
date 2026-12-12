import { ConsumerBottomNav, ConsumerHeader } from "@/components/ConsumerHeader";
import { ConsumerMotionProvider } from "@/components/ConsumerMotionContext";

export default function ConsumerLayout({ children }: { children: React.ReactNode }) {
  return (
    <ConsumerMotionProvider>
      <div className="min-h-screen flex flex-col bg-paper text-ink pb-16 sm:pb-0">
        <ConsumerHeader />

        <main className="flex-1 w-full">{children}</main>

        <footer className="border-t border-line bg-white py-7 text-xs text-ink-muted">
          <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-pine-800 text-[10px] font-display font-extrabold text-citron-400">
                %
              </span>
              <span className="font-semibold text-ink">CazaPrecio MX</span>
              <span className="text-line-strong">/</span>
              <span>Precios verificados en pesos mexicanos (MXN)</span>
            </div>
            <p className="max-w-md text-ink-subtle leading-relaxed sm:text-right">
              Participamos en programas de afiliados de Amazon México y Mercado Libre. Los precios y MSI dependen de cada tienda.
            </p>
          </div>
        </footer>

        <ConsumerBottomNav />
      </div>
    </ConsumerMotionProvider>
  );
}
