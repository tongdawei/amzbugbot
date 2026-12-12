"use client";

import { useState } from "react";
import { CouponCard } from "@/components/CouponCard";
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
    <div className="space-y-6 max-w-4xl mx-auto">
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h1 className="text-2xl font-extrabold text-slate-900">
          🔍 Verifica si el descuento es real antes de comprar
        </h1>
        <p className="text-sm text-slate-600">
          Pega cualquier enlace de <strong>Amazon México</strong> o{" "}
          <strong>Mercado Libre México</strong>. Revisamos el historial de precios para detectar
          “descuentos inflados”, comparamos en la otra tienda y te mostramos alternativas con cupón.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.amazon.com.mx/dp/B0... o https://articulo.mercadolibre.com.mx/MLM-..."
            className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading ? "Analizando..." : "Verificar precio"}
          </button>
        </form>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            {error}
          </div>
        )}
      </section>

      {result && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-sm font-semibold text-slate-800">
              {result.verdict_message_es}
            </div>
            <div className="flex flex-col sm:flex-row gap-4 items-start">
              {result.product.image_url && (
                <img
                  src={result.product.image_url}
                  alt={result.product.title_es}
                  className="h-24 w-24 rounded-xl object-cover border border-slate-100"
                />
              )}
              <div className="space-y-1 flex-1">
                <div className="text-xs font-bold text-emerald-700">
                  {platformLabel(result.platform)} · {result.external_id}
                </div>
                <h2 className="text-lg font-bold text-slate-900">{result.product.title_es}</h2>
                <div className="flex flex-wrap gap-4 text-sm pt-1">
                  <span className="font-extrabold text-slate-900">
                    Actual: {formatMXN(result.product.current_price_mxn)}
                  </span>
                  {result.product.avg_30d_price_mxn && (
                    <span className="text-slate-600">
                      Promedio 30d: {formatMXN(result.product.avg_30d_price_mxn)}
                    </span>
                  )}
                  {result.product.lowest_90d_price_mxn && (
                    <span className="text-emerald-700 font-semibold">
                      Mínimo 90d: {formatMXN(result.product.lowest_90d_price_mxn)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {result.cross_platform_matches.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-base font-bold text-slate-900">
                ⚖️ Alternativas en la otra plataforma
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {result.cross_platform_matches.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <span className="text-[11px] font-bold text-slate-600">
                        {platformLabel(m.platform)}
                      </span>
                      <p className="text-sm font-semibold text-slate-900 line-clamp-2 mt-1">
                        {m.title_es}
                      </p>
                      <p className="text-lg font-extrabold text-emerald-700 mt-1">
                        {formatMXN(m.current_price_mxn)}
                      </p>
                    </div>
                    <a
                      href={m.affiliate_url || m.raw_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-center text-xs font-bold text-white"
                    >
                      Comparar en tienda →
                    </a>
                  </div>
                ))}
              </div>
            </section>
          )}

          {result.clearance_alternatives.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-base font-bold text-slate-900">
                🔥 Alternativas con cupón de liquidación en esta categoría
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {result.clearance_alternatives.map((c) => (
                  <CouponCard key={c.id} coupon={c} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
