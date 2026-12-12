"use client";

import { useState } from "react";
import { CouponCard } from "@/components/CouponCard";
import { FlameIcon, ScaleIcon, ShieldCheckIcon } from "@/components/Icons";
import { PriceHistoryChart } from "@/components/PriceHistoryChart";
import { VerdictTooltip } from "@/components/VerdictTooltip";
import { apiFetch, CheckUrlResponse, formatMXN, platformLabel } from "@/lib/api";

export default function VerifyUrlPage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CheckUrlResponse | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await apiFetch<CheckUrlResponse>("/api/v1/tools/check-url", {
        method: "POST",
        body: JSON.stringify({ url: url.trim() }),
      });
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No pudimos analizar ese enlace. Verifica que sea de Amazon MX o Mercado Libre MX."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      <section className="motion-hero-item rounded-2xl border border-line bg-white p-6 space-y-4">
        <div className="flex items-start gap-3.5">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine-800 text-citron-400">
            <ShieldCheckIcon size={20} />
          </span>
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-ink text-balance leading-tight">
              Verifica si el descuento es real antes de comprar
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              Pega cualquier enlace de <strong className="text-ink">Amazon México</strong> o{" "}
              <strong className="text-ink">Mercado Libre México</strong>. Revisamos el historial de
              precios para detectar descuentos inflados, comparamos en la otra tienda y te mostramos
              alternativas con cupón.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="search-shell flex flex-col sm:flex-row gap-2 rounded-xl border border-line bg-paper p-1.5"
        >
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.amazon.com.mx/dp/B0... o https://articulo.mercadolibre.com.mx/MLM-..."
            className="flex-1 rounded-lg bg-white px-4 py-3 text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="tactile-btn btn-sheen inline-flex items-center justify-center gap-2 rounded-lg bg-pine-800 px-6 py-3 font-display text-sm font-extrabold text-white hover:bg-pine-900 disabled:opacity-70"
          >
            {loading && (
              <span
                aria-hidden="true"
                className="animate-spin-fast inline-block h-4 w-4 rounded-full border-2 border-white/35 border-t-citron-400"
              />
            )}
            <span>{loading ? "Analizando..." : "Verificar precio"}</span>
          </button>
        </form>

        {loading && (
          <div className="space-y-2 pt-1" role="status" aria-live="polite">
            <div className="scan-bar-track h-1.5 w-full rounded-full bg-pine-100">
              <div className="scan-bar-indicator h-full rounded-full bg-pine-800" />
            </div>
            <p className="text-xs font-medium text-pine-800">
              Consultando historial de 90 días y comparando contra la otra tienda…
            </p>
          </div>
        )}

        {error && (
          <div className="motion-card-enter rounded-xl border border-chili-200 bg-chili-50 p-3 text-xs text-chili-700">
            {error}
          </div>
        )}
      </section>

      {loading && (
        <section
          aria-hidden="true"
          className="motion-card-enter rounded-2xl border border-line bg-white p-5 space-y-4"
        >
          <div className="skeleton-block h-10 w-full rounded-xl" />
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <div className="skeleton-block h-24 w-24 rounded-xl shrink-0" />
            <div className="flex-1 space-y-2.5 w-full">
              <div className="skeleton-block h-3.5 w-32 rounded-md" />
              <div className="skeleton-block h-5 w-3/4 rounded-md" />
              <div className="flex gap-3 pt-1">
                <div className="skeleton-block h-5 w-28 rounded-md" />
                <div className="skeleton-block h-5 w-28 rounded-md" />
                <div className="skeleton-block h-5 w-28 rounded-md" />
              </div>
            </div>
          </div>
        </section>
      )}

      {result && (
        <div className="space-y-6">
          <section className="motion-verdict-enter rounded-2xl border border-line bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paper border border-line p-3.5">
              <span className="text-sm font-semibold text-ink">
                {result.verdict_message_es}
              </span>
              <VerdictTooltip verdict={result.price_verdict} size="md" />
            </div>

            <div className="flex flex-col sm:flex-row gap-4 items-start">
              {result.product.image_url && (
                <img
                  src={result.product.image_url}
                  alt={result.product.title_es}
                  className="h-24 w-24 rounded-xl object-cover border border-line shrink-0 bg-paper"
                />
              )}
              <div className="space-y-1 flex-1 min-w-0">
                <div className="text-xs font-bold text-pine-800">
                  {platformLabel(result.platform)} · {result.external_id}
                </div>
                <h2 className="font-display text-lg font-extrabold text-ink">
                  {result.product.title_es}
                </h2>
                <div className="flex flex-wrap gap-4 text-sm pt-1 tabular-nums">
                  <span className="font-display font-extrabold text-ink">
                    Actual: {formatMXN(result.product.current_price_mxn)}
                  </span>
                  {result.product.avg_30d_price_mxn && (
                    <span className="text-ink-muted">
                      Promedio 30d: {formatMXN(result.product.avg_30d_price_mxn)}
                    </span>
                  )}
                  {result.product.lowest_90d_price_mxn && (
                    <span className="text-pine-800 font-bold">
                      Mínimo 90d: {formatMXN(result.product.lowest_90d_price_mxn)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {result.price_history.length > 1 && (
              <div className="pt-3 border-t border-line">
                <PriceHistoryChart
                  points={result.price_history}
                  avg30dPrice={result.product.avg_30d_price_mxn}
                  lowest90dPrice={result.product.lowest_90d_price_mxn}
                />
              </div>
            )}
          </section>

          {result.cross_platform_matches.length > 0 && (
            <section className="space-y-3">
              <h3 className="inline-flex items-center gap-2 font-display text-base font-extrabold text-ink">
                <ScaleIcon size={17} className="text-pine-800" />
                <span>Alternativas en la otra plataforma</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {result.cross_platform_matches.map((m, idx) => (
                  <div
                    key={m.id}
                    style={{ animationDelay: `${idx * 55}ms` }}
                    className="motion-card-enter card-shell"
                  >
                    <div className="card-surface h-full rounded-2xl border border-line bg-white p-4 flex flex-col justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-bold text-ink-muted">
                          {platformLabel(m.platform)}
                        </span>
                        <p className="text-sm font-bold text-ink line-clamp-2 mt-1">
                          {m.title_es}
                        </p>
                        <p className="font-display text-lg font-extrabold text-pine-800 mt-1 tabular-nums">
                          {formatMXN(m.current_price_mxn)}
                        </p>
                      </div>
                      <a
                        href={m.affiliate_url || m.raw_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tactile-btn rounded-lg bg-ink px-3 py-2 text-center text-xs font-bold text-white hover:bg-pine-800"
                      >
                        Comparar en tienda
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {result.clearance_alternatives.length > 0 && (
            <section className="space-y-3">
              <h3 className="inline-flex items-center gap-2 font-display text-base font-extrabold text-ink">
                <FlameIcon size={17} className="text-chili-600" />
                <span>Alternativas con cupón de liquidación en esta categoría</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {result.clearance_alternatives.map((c, idx) => (
                  <CouponCard key={c.id} coupon={c} index={idx} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
