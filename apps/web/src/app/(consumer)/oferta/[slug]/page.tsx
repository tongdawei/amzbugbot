import Link from "next/link";
import { notFound } from "next/navigation";
import { CouponCard } from "@/components/CouponCard";
import { apiFetch, DealDetailResponse, formatMXN, platformLabel, verdictBadge } from "@/lib/api";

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
  const badge = verdictBadge(coupon.price_verdict);

  return (
    <div className="space-y-8">
      <nav className="text-xs text-slate-500">
        <Link href="/" className="hover:text-emerald-700">
          Inicio
        </Link>{" "}
        / <span className="text-slate-700">{coupon.ai_title_es}</span>
      </nav>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 flex items-center justify-center bg-slate-50 rounded-2xl p-4">
          {prod?.image_url ? (
            <img
              src={prod.image_url}
              alt={coupon.ai_title_es}
              className="max-h-64 rounded-xl object-contain"
            />
          ) : (
            <div className="h-48 w-full flex items-center justify-center text-slate-400 text-sm">
              Sin imagen
            </div>
          )}
        </div>

        <div className="md:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-amber-300">
              {platformLabel(coupon.platform)}
            </span>
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${badge.className}`}>
              {badge.label}
            </span>
            <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
              -{Math.round(Number(coupon.real_discount_pct))}% real vs promedio 30d
            </span>
          </div>

          <h1 className="text-2xl font-extrabold text-slate-900">{coupon.ai_title_es}</h1>

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-black text-emerald-700">
              {formatMXN(coupon.final_price_mxn ?? prod?.current_price_mxn)}
            </span>
            {prod?.current_price_mxn && (
              <span className="text-base text-slate-400 line-through">
                {formatMXN(prod.current_price_mxn)}
              </span>
            )}
          </div>

          {coupon.ai_bullets_es.length > 0 && (
            <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
              {coupon.ai_bullets_es.map((b, idx) => (
                <li key={idx}>{b}</li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            {coupon.promo_code && (
              <div className="rounded-xl border-2 border-dashed border-emerald-500 bg-emerald-50 px-5 py-3 text-sm font-black text-emerald-800">
                Código: {coupon.promo_code}
              </div>
            )}
            <a
              href={coupon.go_url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-slate-900 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-700 transition-colors"
            >
              Aprovechar oferta en {platformLabel(coupon.platform)} →
            </a>
          </div>

          {prod && (
            <div className="text-xs text-slate-500 pt-2 border-t border-slate-100 flex flex-wrap gap-4">
              {prod.avg_30d_price_mxn && (
                <span>Promedio 30 días: {formatMXN(prod.avg_30d_price_mxn)}</span>
              )}
              {prod.lowest_90d_price_mxn && (
                <span>Mínimo 90 días: {formatMXN(prod.lowest_90d_price_mxn)}</span>
              )}
              <span>Actualizado: {new Date(prod.price_updated_at).toLocaleString("es-MX")}</span>
            </div>
          )}
        </div>
      </section>

      {price_history.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">📈 Historial de precios reciente</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {price_history.slice(-8).map((pt, idx) => (
              <div key={idx} className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                <div className="text-xs text-slate-500">
                  {new Date(pt.recorded_at).toLocaleDateString("es-MX")}
                </div>
                <div className="text-sm font-bold text-slate-900 mt-0.5">
                  {formatMXN(pt.price_mxn)}
                </div>
                <div className="text-[10px] uppercase text-slate-400">{pt.source}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {alternatives.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            💡 Alternativas con cupón en la misma categoría
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {alternatives.map((alt) => (
              <CouponCard key={alt.id} coupon={alt} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
