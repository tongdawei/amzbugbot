import Link from "next/link";
import { CouponCard } from "@/components/CouponCard";
import { apiFetch, DealsListResponse } from "@/lib/api";

const CATEGORIES = [
  { slug: "", label: "🔥 Todo" },
  { slug: "tecnologia", label: "🎧 3C y Celulares" },
  { slug: "hogar-inteligente", label: "🏠 Hogar Inteligente" },
  { slug: "electrodomesticos", label: "🍳 Cocina y Hogar" },
];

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
    detail: "Compras desde $2,000 con tarjeta digital",
    code: "BBVA10MX",
  },
  {
    bank: "Mercado Pago",
    store: "Mercado Libre",
    badge: "-$150 MXN",
    detail: "Compras desde $1,200 en envío FULL",
    code: "MPAGO150",
  },
  {
    bank: "MSI / OXXO",
    store: "Ambas tiendas",
    badge: "Hasta 12 MSI",
    detail: "Meses sin intereses o pago en efectivo OXXO",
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

  let deals: DealsListResponse = { items: [], total: 0, page: 1, page_size: 20 };
  let apiError = false;
  try {
    const params = new URLSearchParams({ sort });
    if (category) params.set("category", category);
    if (platform) params.set("platform", platform);
    deals = await apiFetch<DealsListResponse>(`/api/v1/deals?${params.toString()}`);
  } catch {
    apiError = true;
  }

  const filteredItems = deals.items.filter((c) => {
    if (onlyMsi && (!c.product || c.product.msi_months <= 0)) return false;
    if (onlyLocal && (!c.product || !c.product.is_local_warehouse)) return false;
    return true;
  });

  function buildUrl(overrides: Record<string, string | null>) {
    const next = new URLSearchParams();
    const base: Record<string, string> = {
      ...(category ? { category } : {}),
      ...(sort !== "featured" ? { sort } : {}),
      ...(platform ? { platform } : {}),
      ...(onlyMsi ? { msi: "1" } : {}),
      ...(onlyLocal ? { local: "1" } : {}),
    };
    for (const [k, v] of Object.entries(overrides)) {
      if (v === null || v === "") delete base[k];
      else base[k] = v;
    }
    for (const [k, v] of Object.entries(base)) next.set(k, v);
    const qs = next.toString();
    return qs ? `/?${qs}` : "/";
  }

  return (
    <div className="space-y-5">
      {/* Compact Mobile-First Hero + Instant Search */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 p-5 sm:p-7 text-white shadow-lg">
        <div className="max-w-2xl space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 font-semibold text-emerald-200">
              <span className="relative flex h-2 w-2">
                <span className="animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              🇲🇽 Amazon MX + Mercado Libre en vivo
            </span>
            <span className="text-emerald-200/90 font-medium">
              ✓ Precios en MXN verificados contra inflados
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
            Compara precios reales y caza cupones ocultos sin trucos
          </h1>

          <form action="/buscar" method="GET" className="flex flex-col sm:flex-row gap-2 pt-1">
            <input
              type="text"
              name="q"
              placeholder="¿Qué buscas hoy? Ej. audífonos, freidora, celular..."
              className="flex-1 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400 transition-shadow"
            />
            <button
              type="submit"
              className="btn-shimmer rounded-xl bg-emerald-500 px-6 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 active:scale-95 transition-all"
            >
              Buscar y Comparar
            </button>
          </form>

          {/* Mexican Trending Quick Searches */}
          <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pt-1 text-xs">
            <span className="text-slate-300 font-medium">Lo más buscado:</span>
            {HOT_SEARCHES.map((term) => (
              <Link
                key={term}
                href={`/buscar?q=${encodeURIComponent(term)}`}
                className="rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-1 text-slate-100 transition-colors"
              >
                {term}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Mexican Bank & Payment Promos Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {BANK_STRIP.map((b) => (
          <div
            key={b.bank}
            className="rounded-2xl border border-emerald-200/80 bg-white px-4 py-3 flex items-center justify-between gap-2 shadow-sm"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <span>💳 {b.bank}</span>
                <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-800">
                  {b.badge}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                {b.store} · {b.detail}
              </p>
            </div>
            {b.code && (
              <span className="shrink-0 rounded-lg border border-dashed border-emerald-500 bg-emerald-50 px-2 py-1 text-[11px] font-black text-emerald-800">
                {b.code}
              </span>
            )}
          </div>
        ))}
      </section>

      {/* Category & Mexican Quick Filters (MSI / Prime-FULL / Store) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => {
              const active = category === cat.slug;
              return (
                <Link
                  key={cat.slug || "all"}
                  href={buildUrl({ category: cat.slug || null })}
                  className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold border transition-colors ${
                    active
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-slate-700 border-slate-200 hover:border-emerald-400"
                  }`}
                >
                  {cat.label}
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Orden:</span>
            <Link
              href={buildUrl({ sort: "featured" })}
              className={sort === "featured" ? "font-bold text-emerald-700" : "hover:text-slate-900"}
            >
              🔥 Más calientes
            </Link>
            <Link
              href={buildUrl({ sort: "discount" })}
              className={sort === "discount" ? "font-bold text-emerald-700" : "hover:text-slate-900"}
            >
              Mayor % OFF
            </Link>
          </div>
        </div>

        {/* Mexican shopper toggles */}
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-xs">
          <Link
            href={buildUrl({ msi: onlyMsi ? null : "1" })}
            className={`rounded-full px-3 py-1 font-semibold border ${
              onlyMsi
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            💳 Solo con MSI
          </Link>
          <Link
            href={buildUrl({ local: onlyLocal ? null : "1" })}
            className={`rounded-full px-3 py-1 font-semibold border ${
              onlyLocal
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            ⚡ Envío Local (Prime / FULL)
          </Link>
          <Link
            href={buildUrl({ platform: platform === "amazon_mx" ? null : "amazon_mx" })}
            className={`rounded-full px-3 py-1 font-semibold border ${
              platform === "amazon_mx"
                ? "bg-slate-900 text-amber-300 border-slate-900"
                : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            Amazon MX
          </Link>
          <Link
            href={buildUrl({ platform: platform === "mercadolibre_mx" ? null : "mercadolibre_mx" })}
            className={`rounded-full px-3 py-1 font-semibold border ${
              platform === "mercadolibre_mx"
                ? "bg-yellow-300 text-slate-900 border-yellow-400"
                : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            Mercado Libre
          </Link>
        </div>
      </section>

      {/* Deals Grid */}
      {apiError ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          No pudimos cargar las ofertas en este momento. Intenta recargar en unos segundos.
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No hay ofertas que coincidan con esos filtros.{" "}
          <Link href="/" className="text-emerald-700 font-bold underline">
            Ver todas las ofertas
          </Link>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((coupon, idx) => (
            <CouponCard key={coupon.id} coupon={coupon} index={idx} />
          ))}
        </section>
      )}

      {/* WhatsApp Channel Retention Banner */}
      <section
        id="whatsapp-canal"
        className="rounded-3xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <span className="text-xs font-extrabold text-emerald-700">
            📲 CANAL GRATUITO DE WHATSAPP · CERO SPAM
          </span>
          <h2 className="text-lg font-black text-slate-900">
            Recibe los ofertones y errores de precio antes de que se agoten
          </h2>
          <p className="text-xs text-slate-600">
            Solo enviamos descuentos reales verificados con historial de 90 días en Amazon MX y Mercado Libre.
          </p>
        </div>
        <a
          href="https://whatsapp.com/channel/"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-shimmer shrink-0 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-emerald-700 active:scale-95 transition-all"
        >
          Unirme gratis al Canal →
        </a>
      </section>
    </div>
  );
}
