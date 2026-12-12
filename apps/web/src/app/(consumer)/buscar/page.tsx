import { CopyCodeButton } from "@/components/CopyCodeButton";
import { CouponCard } from "@/components/CouponCard";
import {
  CreditCardIcon,
  FlameIcon,
  ScaleIcon,
  SearchIcon,
  StarIcon,
  TruckIcon,
} from "@/components/Icons";
import { RevealCard } from "@/components/RevealCard";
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
    <div className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-7">
      <section className="motion-hero-item rounded-2xl border border-line bg-white p-5 sm:p-6 space-y-3">
        <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-ink">
          Comparar precios en Amazon MX y Mercado Libre
        </h1>
        <form
          action="/buscar"
          method="GET"
          className="search-shell flex flex-col sm:flex-row gap-2 rounded-xl border border-line bg-paper p-1.5"
        >
          <div className="flex flex-1 items-center gap-2 rounded-lg bg-white px-3">
            <SearchIcon size={16} className="text-ink-subtle" />
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="Ej. audífonos bluetooth, cargador GaN, tenis Nike..."
              className="w-full bg-transparent py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
            />
          </div>
          <select
            name="platform"
            defaultValue={platform}
            className="rounded-lg border border-line px-3 py-2.5 text-sm bg-white text-ink font-medium"
          >
            <option value="">Todas las tiendas</option>
            <option value="amazon_mx">Solo Amazon MX</option>
            <option value="mercadolibre_mx">Solo Mercado Libre</option>
          </select>
          <button
            type="submit"
            className="tactile-btn btn-sheen rounded-lg bg-pine-800 px-6 py-2.5 font-display text-sm font-extrabold text-white hover:bg-pine-900"
          >
            Buscar
          </button>
        </form>
      </section>

      {errorMsg && (
        <div className="motion-card-enter rounded-xl border border-chili-200 bg-chili-50 p-4 text-sm text-chili-700">
          {errorMsg}
        </div>
      )}

      {data && (
        <div className="space-y-8">
          {data.clearance_coupons.length > 0 && (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="inline-flex items-center gap-2 font-display text-lg font-extrabold text-ink">
                  <FlameIcon size={17} className="text-chili-600" />
                  <span>Ofertas con cupón exclusivo para “{data.query}”</span>
                </h2>
                <span className="text-xs text-pine-800 font-semibold">
                  Verificados contra historial
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {data.clearance_coupons.map((c, idx) => (
                  <CouponCard key={c.id} coupon={c} index={idx} />
                ))}
              </div>
            </section>
          )}

          {data.public_promos.length > 0 && (
            <section className="motion-card-enter rounded-2xl border border-pine-200 bg-pine-50 p-5 space-y-3">
              <h2 className="inline-flex items-center gap-2 font-display text-base font-extrabold text-pine-900">
                <CreditCardIcon size={16} className="text-pine-800" />
                <span>Cupones bancarios y promos generales hoy en México</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.public_promos.map((promo) => (
                  <div key={promo.id} className="card-shell">
                    <div className="card-surface rounded-xl border border-pine-200 bg-white p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-pine-800">
                          {platformLabel(promo.platform)}
                          {promo.bank_name ? ` · ${promo.bank_name}` : ""}
                        </div>
                        <p className="text-xs font-medium text-ink line-clamp-2 mt-0.5">
                          {promo.ai_title_es}
                        </p>
                      </div>
                      {promo.promo_code && (
                        <CopyCodeButton
                          code={promo.promo_code}
                          couponId={promo.id}
                          variant="compact"
                          prefix=""
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 font-display text-lg font-extrabold text-ink tabular-nums">
                <ScaleIcon size={17} className="text-pine-800" />
                <span>Comparación de precios ({data.platform_products.length} resultados)</span>
              </h2>
              {data.cached && <span className="text-[11px] text-ink-subtle">Resultado en caché</span>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.platform_products.map((p, idx) => (
                <RevealCard key={p.id} index={idx}>
                  <div className="card-shell h-full">
                    <div className="card-surface h-full rounded-2xl border border-line bg-white p-4 flex flex-col justify-between gap-3">
                      <div className="flex gap-3">
                        {p.image_url && (
                          <div className="h-20 w-20 rounded-xl overflow-hidden shrink-0 border border-line bg-paper">
                            <img
                              src={p.image_url}
                              alt={p.title_es}
                              className="card-image-zoom h-full w-full object-cover"
                            />
                          </div>
                        )}
                        <div className="min-w-0">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              p.platform === "amazon_mx"
                                ? "bg-ink text-amber-300"
                                : "bg-[#FFE600] text-ink"
                            }`}
                          >
                            {platformLabel(p.platform)}
                          </span>
                          <h3 className="mt-1 text-sm font-bold text-ink line-clamp-2 leading-snug">
                            {p.title_es}
                          </h3>
                          <div className="mt-1 font-display text-xl font-extrabold text-ink tabular-nums">
                            {formatMXN(p.current_price_mxn)}
                          </div>
                          <div className="text-[11px] text-ink-muted flex flex-wrap items-center gap-2.5 mt-1 tabular-nums">
                            {p.is_local_warehouse && (
                              <span className="inline-flex items-center gap-1">
                                <TruckIcon size={12} className="text-ink-subtle" />
                                <span>Local</span>
                              </span>
                            )}
                            {p.msi_months > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <CreditCardIcon size={12} className="text-ink-subtle" />
                                <span>{p.msi_months} MSI</span>
                              </span>
                            )}
                            {p.rating && (
                              <span className="inline-flex items-center gap-0.5">
                                <StarIcon size={12} className="text-amber-400" />
                                <span>{p.rating}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2.5 border-t border-line">
                        <span className="text-[10px] text-ink-subtle tabular-nums">
                          {new Date(p.price_updated_at).toLocaleDateString("es-MX")}
                        </span>
                        <a
                          href={p.affiliate_url || p.raw_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tactile-btn rounded-lg bg-ink px-3 py-1.5 text-xs font-bold text-white hover:bg-pine-800"
                        >
                          Ver en tienda
                        </a>
                      </div>
                    </div>
                  </div>
                </RevealCard>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
