import Link from "next/link";
import { CopyCodeButton } from "@/components/CopyCodeButton";
import { DealsExplorer } from "@/components/DealsExplorer";
import {
  CreditCardIcon,
  FlameIcon,
  MxFlagIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "@/components/Icons";
import { apiFetch, DealsListResponse, formatMXN, platformLabel } from "@/lib/api";

const HOT_SEARCHES = [
  "Audífonos",
  "Cargador GaN",
  "Freidora de aire",
  "Cámara WiFi",
  "Power Bank",
  "Tenis",
];

const BANK_STRIP = [
  {
    bank: "BBVA",
    store: "Amazon MX",
    badge: "10% OFF",
    detail: "Desde $2,000 con tarjeta digital",
    code: "BBVA10MX",
  },
  {
    bank: "Mercado Pago",
    store: "Mercado Libre",
    badge: "-$150 MXN",
    detail: "Desde $1,200 en envío FULL",
    code: "MPAGO150",
  },
  {
    bank: "MSI / OXXO",
    store: "Ambas tiendas",
    badge: "Hasta 12 MSI",
    detail: "Meses sin intereses o pago en OXXO",
    code: null,
  },
];

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    sort?: string;
    platform?: string;
    msi?: string;
    local?: string;
  }>;
}) {
  const sp = await searchParams;
  const category = sp.category || "";
  const sort = sp.sort || "featured";
  const platform = sp.platform || "";
  const onlyMsi = sp.msi === "1";
  const onlyLocal = sp.local === "1";

  let deals: DealsListResponse = { items: [], total: 0, page: 1, page_size: 50 };
  let apiError = false;
  try {
    deals = await apiFetch<DealsListResponse>("/api/v1/deals?sort=featured&page_size=50");
  } catch {
    apiError = true;
  }

  const spotlight = deals.items[0] || null;
  const spotProd = spotlight?.product;
  const spotOrig = Number(spotProd?.current_price_mxn || 0);
  const spotFinal = Number(spotlight?.final_price_mxn ?? spotOrig);
  const spotSaved = spotOrig > spotFinal ? spotOrig - spotFinal : 0;
  const spotHeat = spotlight
    ? Math.max(
        10,
        Math.round(
          spotlight.valid_clicks * 0.8 +
            spotlight.reported_valid_count * 6 -
            spotlight.reported_invalid_count * 15
        )
      )
    : 0;

  return (
    <div>
      {/* Committed Full-Bleed Pine Masthead Band — puts live mechanism right in viewport 1 */}
      <section className="pine-hero-field border-b border-pine-950/30 text-white">
        <div className="max-w-6xl mx-auto px-4 py-7 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-center">
          {/* Left: Editorial headline + crisp utility search */}
          <div className="lg:col-span-7 space-y-4">
            <div
              style={{ animationDelay: "0ms" }}
              className="motion-hero-item flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-pine-100"
            >
              <span className="inline-flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-citron-400" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-citron-400" />
                </span>
                <MxFlagIcon />
                <span className="font-semibold text-white">Amazon MX y Mercado Libre</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-pine-100/90">
                <ShieldCheckIcon size={14} className="text-citron-400" />
                <span>Verificado contra precios inflados</span>
              </span>
            </div>

            <h1
              style={{ animationDelay: "50ms" }}
              className="motion-hero-item font-display text-3xl sm:text-[2.65rem] font-extrabold tracking-[-0.03em] leading-[1.06] text-balance text-white"
            >
              Precios reales y cupones ocultos sin trucos.
            </h1>

            <p
              style={{ animationDelay: "90ms" }}
              className="motion-hero-item text-sm sm:text-[15px] text-pine-100/90 max-w-xl leading-relaxed"
            >
              Contrastamos cada oferta contra su historial de 90 días en MXN para mostrarte solo rebajas comprobadas y códigos activos.
            </p>

            <form
              action="/buscar"
              method="GET"
              style={{ animationDelay: "130ms" }}
              className="motion-hero-item search-shell flex flex-col sm:flex-row gap-2 rounded-2xl bg-white p-1.5 shadow-[0_14px_32px_-12px_rgba(5,46,34,0.45)]"
            >
              <div className="flex flex-1 items-center gap-2.5 pl-3 pr-2">
                <SearchIcon size={17} className="text-ink-subtle" />
                <input
                  type="text"
                  name="q"
                  placeholder="Busca audífonos, freidora, cargador GaN, tenis..."
                  className="w-full bg-transparent py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="tactile-btn btn-sheen rounded-xl bg-citron-400 px-6 py-2.5 font-display text-sm font-extrabold text-ink hover:bg-citron-300"
              >
                Buscar y comparar
              </button>
            </form>

            {/* Trending Quick Searches — quiet inline typographic links */}
            <div
              style={{ animationDelay: "170ms" }}
              className="motion-hero-item flex items-center gap-2 overflow-x-auto whitespace-nowrap pt-0.5 text-xs"
            >
              <span className="text-pine-200 font-medium">Tendencias:</span>
              {HOT_SEARCHES.map((term) => (
                <Link
                  key={term}
                  href={`/buscar?q=${encodeURIComponent(term)}`}
                  className="tactile-chip rounded-md bg-pine-900/65 hover:bg-pine-900 border border-white/10 px-2.5 py-1 text-pine-100 hover:text-white"
                >
                  {term}
                </Link>
              ))}
            </div>
          </div>

          {/* Right: Live #1 Spotlight Deal Ticket (proves the mechanism in viewport 1) */}
          {spotlight && (
            <div
              style={{ animationDelay: "120ms" }}
              className="motion-hero-item lg:col-span-5"
            >
              <div className="rounded-2xl bg-white text-ink border border-pine-950/15 shadow-[0_20px_42px_-18px_rgba(5,46,34,0.5)] overflow-hidden">
                {/* Spotlight Top Rail */}
                <div className="flex items-center justify-between gap-2 bg-paper px-4 py-2.5 border-b border-line">
                  <div className="flex items-center gap-2 text-xs font-bold text-ink">
                    <span className="inline-flex items-center gap-1 text-chili-600 tabular-nums">
                      <FlameIcon size={13} />
                      <span>{spotHeat}°</span>
                    </span>
                    <span className="text-line-strong">/</span>
                    <span className="text-ink-muted">Destacada hoy en {platformLabel(spotlight.platform)}</span>
                  </div>
                  <span className="rounded-md bg-citron-400 px-2 py-0.5 font-display text-xs font-extrabold text-ink tabular-nums">
                    -{Math.round(Number(spotlight.real_discount_pct))}%
                  </span>
                </div>

                {/* Product Body */}
                <div className="p-4 space-y-3.5">
                  <Link href={`/oferta/${spotlight.slug}`} className="flex gap-3.5 group">
                    {spotProd?.image_url && (
                      <div className="h-20 w-20 rounded-xl overflow-hidden border border-line shrink-0 bg-paper">
                        <img
                          src={spotProd.image_url}
                          alt={spotlight.ai_title_es}
                          className="card-image-zoom h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm font-bold text-ink group-hover:text-pine-800 transition-colors duration-150 line-clamp-2 leading-snug">
                        {spotlight.ai_title_es}
                      </h2>
                      <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
                        <span className="font-display text-2xl font-extrabold tracking-[-0.02em] text-pine-800 leading-none">
                          {formatMXN(spotFinal)}
                        </span>
                        {spotOrig > spotFinal && (
                          <span className="text-xs text-ink-subtle line-through">
                            {formatMXN(spotOrig)}
                          </span>
                        )}
                      </div>
                      {spotSaved > 0 && (
                        <p className="mt-1 text-[11px] font-semibold text-pine-700 tabular-nums">
                          Ahorro verificado de {formatMXN(spotSaved)}
                        </p>
                      )}
                    </div>
                  </Link>

                  <div className="pt-3 border-t border-dashed border-line-strong flex items-center gap-2">
                    {spotlight.promo_code && (
                      <CopyCodeButton
                        code={spotlight.promo_code}
                        couponId={spotlight.id}
                        variant="card"
                      />
                    )}
                    <Link
                      href={`/oferta/${spotlight.slug}`}
                      className="tactile-btn shrink-0 rounded-xl bg-ink px-4 py-2 text-xs font-bold text-white hover:bg-pine-800"
                    >
                      Ver historial
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Full-Bleed Bank & Payment Promos Ledger (zero truncated floating boxes) */}
      <section className="bg-white border-b border-line">
        <div className="max-w-6xl mx-auto px-4 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-line">
          {BANK_STRIP.map((b) => (
            <div
              key={b.bank}
              className="py-3 md:px-4 first:md:pl-0 last:md:pr-0 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-ink whitespace-nowrap">
                    <CreditCardIcon size={14} className="text-pine-800" />
                    <span>{b.bank}</span>
                  </span>
                  <span className="rounded bg-pine-50 border border-pine-200/70 px-1.5 py-0.5 text-[10px] font-extrabold text-pine-800 tabular-nums whitespace-nowrap">
                    {b.badge}
                  </span>
                </div>
                <p className="text-[11px] text-ink-muted mt-0.5 leading-snug">
                  {b.store}: {b.detail}
                </p>
              </div>
              {b.code && <CopyCodeButton code={b.code} variant="compact" prefix="" />}
            </div>
          ))}
        </div>
      </section>

      {/* Main Editorial Workspace */}
      <div className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-8">
        <DealsExplorer
          initialItems={deals.items}
          apiError={apiError}
          initialCategory={category}
          initialSort={sort}
          initialPlatform={platform}
          initialOnlyMsi={onlyMsi}
          initialOnlyLocal={onlyLocal}
        />
      </div>
    </div>
  );
}
