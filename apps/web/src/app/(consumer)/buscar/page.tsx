import { CouponCard } from "@/components/CouponCard";
import { apiFetch, formatMXN, platformLabel, SearchResponse } from "@/lib/api";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; platform?: string; category?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp.q || "").trim();
  const platform = sp.platform || "";

  let data: SearchResponse | null = null;
  let errorMsg = "";

  if (q) {
    try {
      const params = new URLSearchParams({ q });
      if (platform) params.set("platform", platform);
      data = await apiFetch<SearchResponse>(`/api/v1/search?${params.toString()}`);
    } catch {
      errorMsg = "No pudimos consultar el comparador en este momento. Intenta de nuevo.";
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">
          Comparar precios en Amazon MX y Mercado Libre
        </h1>
        <form action="/buscar" method="GET" className="mt-3 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Ej. audífonos bluetooth, cargador GaN, tenis Nike..."
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
          />
          <select
            name="platform"
            defaultValue={platform}
            className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white"
          >
            <option value="">Todas las tiendas</option>
            <option value="amazon_mx">Solo Amazon MX</option>
            <option value="mercadolibre_mx">Solo Mercado Libre</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
          >
            Buscar
          </button>
        </form>
      </section>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {data && (
        <div className="space-y-8">
          {/* 1. Top B2B Clearance Coupons */}
          {data.clearance_coupons.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  🔥 Ofertas con Cupón Exclusivo para “{data.query}”
                </h2>
                <span className="text-xs text-emerald-700 font-semibold">
                  Verificados contra historial
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {data.clearance_coupons.map((c) => (
                  <CouponCard key={c.id} coupon={c} />
                ))}
              </div>
            </section>
          )}

          {/* 2. Public & Bank Promos Fallback */}
          {data.public_promos.length > 0 && (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
              <h2 className="text-sm font-bold text-emerald-900">
                💳 Cupones Bancarios y Promos Generales Disponibles Hoy en México
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.public_promos.map((promo) => (
                  <div
                    key={promo.id}
                    className="rounded-xl border border-emerald-200 bg-white p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-emerald-700">
                        {platformLabel(promo.platform)} {promo.bank_name ? `· ${promo.bank_name}` : ""}
                      </div>
                      <p className="text-xs font-medium text-slate-800 line-clamp-2 mt-0.5">
                        {promo.ai_title_es}
                      </p>
                    </div>
                    {promo.promo_code && (
                      <span className="shrink-0 rounded-lg border border-dashed border-emerald-500 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
                        {promo.promo_code}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 3. Dual-Platform Price Comparison */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                ⚖️ Comparación de Precios ({data.platform_products.length} resultados)
              </h2>
              {data.cached && <span className="text-[11px] text-slate-400">Resultado en caché</span>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.platform_products.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex gap-3">
                    {p.image_url && (
                      <img
                        src={p.image_url}
                        alt={p.title_es}
                        className="h-20 w-20 rounded-xl object-cover shrink-0 border border-slate-100"
                      />
                    )}
                    <div className="min-w-0">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          p.platform === "amazon_mx"
                            ? "bg-slate-900 text-amber-300"
                            : "bg-yellow-300 text-slate-900"
                        }`}
                      >
                        {platformLabel(p.platform)}
                      </span>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900 line-clamp-2">
                        {p.title_es}
                      </h3>
                      <div className="mt-1 text-lg font-extrabold text-slate-900">
                        {formatMXN(p.current_price_mxn)}
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap gap-2 mt-0.5">
                        {p.is_local_warehouse && <span>🚚 Local</span>}
                        {p.msi_months > 0 && <span>💳 {p.msi_months} MSI</span>}
                        {p.rating && <span>⭐ {p.rating}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-[10px] text-slate-400">
                      Actualizado: {new Date(p.price_updated_at).toLocaleDateString("es-MX")}
                    </span>
                    <a
                      href={p.affiliate_url || p.raw_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Ver en tienda →
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
