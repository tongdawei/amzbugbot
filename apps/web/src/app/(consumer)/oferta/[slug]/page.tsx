import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyCodeButton } from "@/components/CopyCodeButton";
import { CouponCard } from "@/components/CouponCard";
import { SparklesIcon, TrendingDownIcon } from "@/components/Icons";
import { PriceHistoryChart } from "@/components/PriceHistoryChart";
import { VerdictTooltip } from "@/components/VerdictTooltip";
import { apiFetch, DealDetailResponse, formatMXN, platformLabel } from "@/lib/api";

export default async function DealDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let detail: DealDetailResponse;
  try {
    detail = await apiFetch<DealDetailResponse>(`/api/v1/deals/${encodeURIComponent(slug)}`);
  } catch {
    notFound();
  }

  const { coupon, price_history, alternatives } = detail;
  const prod = coupon.product;

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-8">
      <nav
        style={{ animationDelay: "0ms" }}
        className="motion-hero-item text-xs text-ink-muted flex items-center gap-2"
      >
        <Link href="/" className="hover:text-pine-800 transition-colors font-semibold">
          Inicio
        </Link>
        <span className="text-line-strong">/</span>
        <span className="text-ink truncate">{coupon.ai_title_es}</span>
      </nav>

      <section
        style={{ animationDelay: "45ms" }}
        className="motion-hero-item rounded-2xl border border-line bg-white p-6 grid grid-cols-1 md:grid-cols-3 gap-6"
      >
        <div className="md:col-span-1 card-shell flex items-center justify-center bg-paper border border-line rounded-xl p-5 overflow-hidden">
          {prod?.image_url ? (
            <img
              src={prod.image_url}
              alt={coupon.ai_title_es}
              className="card-image-zoom max-h-64 rounded-lg object-contain"
            />
          ) : (
            <div className="h-48 w-full flex items-center justify-center text-ink-subtle text-sm">
              Sin imagen
            </div>
          )}
        </div>

        <div className="md:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                coupon.platform === "amazon_mx"
                  ? "bg-ink text-amber-300"
                  : "bg-[#FFE600] text-ink"
              }`}
            >
              {platformLabel(coupon.platform)}
            </span>
            <VerdictTooltip verdict={coupon.price_verdict} size="md" />
            <span className="rounded-md bg-citron-400 border border-pine-800/15 px-2.5 py-1 font-display text-xs font-extrabold text-ink tabular-nums">
              -{Math.round(Number(coupon.real_discount_pct))}% vs promedio 30d
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.025em] text-ink text-balance leading-tight">
            {coupon.ai_title_es}
          </h1>

          <div className="flex items-baseline gap-3 tabular-nums">
            <span className="font-display text-4xl font-extrabold tracking-[-0.03em] text-pine-800 leading-none">
              {formatMXN(coupon.final_price_mxn ?? prod?.current_price_mxn)}
            </span>
            {prod?.current_price_mxn && (
              <span className="text-base text-ink-subtle line-through">
                {formatMXN(prod.current_price_mxn)}
              </span>
            )}
          </div>

          {coupon.ai_bullets_es.length > 0 && (
            <ul className="space-y-1.5 text-sm text-ink-muted list-disc pl-5 leading-relaxed">
              {coupon.ai_bullets_es.map((b, idx) => (
                <li key={idx}>{b}</li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            {coupon.promo_code && (
              <CopyCodeButton
                code={coupon.promo_code}
                couponId={coupon.id}
                variant="hero"
                prefix="Código:"
              />
            )}
            <a
              href={coupon.go_url}
              target="_blank"
              rel="noopener noreferrer"
              className="tactile-btn btn-sheen inline-flex items-center justify-center rounded-xl bg-ink px-6 py-3 text-sm font-bold text-white hover:bg-pine-800"
            >
              Ir a {platformLabel(coupon.platform)}
            </a>
          </div>

          {prod && (
            <div className="text-xs text-ink-muted pt-3 border-t border-line flex flex-wrap gap-x-5 gap-y-1.5 tabular-nums">
              {prod.avg_30d_price_mxn && (
                <span>Promedio 30 días: {formatMXN(prod.avg_30d_price_mxn)}</span>
              )}
              {prod.lowest_90d_price_mxn && (
                <span className="text-pine-800 font-bold">
                  Mínimo 90 días: {formatMXN(prod.lowest_90d_price_mxn)}
                </span>
              )}
              <span className="text-ink-subtle">
                Actualizado: {new Date(prod.price_updated_at).toLocaleString("es-MX")}
              </span>
            </div>
          )}
        </div>
      </section>

      {price_history.length > 0 && (
        <section
          style={{ animationDelay: "110ms" }}
          className="motion-hero-item rounded-2xl border border-line bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-extrabold text-ink">
              <TrendingDownIcon size={18} className="text-pine-800" />
              <span>Historial de precios reciente</span>
            </h2>
            <span className="text-xs text-ink-subtle">
              Desliza sobre la línea para ver cada registro
            </span>
          </div>
          <PriceHistoryChart
            points={price_history}
            avg30dPrice={prod?.avg_30d_price_mxn}
            lowest90dPrice={prod?.lowest_90d_price_mxn}
          />
        </section>
      )}

      {alternatives.length > 0 && (
        <section className="space-y-4">
          <h2 className="inline-flex items-center gap-2 font-display text-lg font-extrabold text-ink">
            <SparklesIcon size={17} className="text-pine-800" />
            <span>Alternativas con cupón en la misma categoría</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {alternatives.map((alt, idx) => (
              <CouponCard key={alt.id} coupon={alt} index={idx} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
