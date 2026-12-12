"use client";

import Link from "next/link";
import { CSSProperties, useState } from "react";
import {
  apiFetch,
  CouponCardData,
  formatMXN,
  platformLabel,
  verdictBadge,
} from "@/lib/api";

const CONFETTI_OFFSETS = [
  { dx: "-26px", dy: "-22px", bg: "#10b981" },
  { dx: "0px", dy: "-30px", bg: "#f59e0b" },
  { dx: "26px", dy: "-22px", bg: "#059669" },
  { dx: "-18px", dy: "-10px", bg: "#38bdf8" },
  { dx: "18px", dy: "-10px", bg: "#f97316" },
];

export function CouponCard({
  coupon,
  index = 0,
}: {
  coupon: CouponCardData;
  index?: number;
}) {
  const [copied, setCopied] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);
  const [voted, setVoted] = useState<"valid" | "invalid" | null>(null);
  const [heatBounce, setHeatBounce] = useState(false);
  const [showPlusHeat, setShowPlusHeat] = useState(false);
  const [validCount, setValidCount] = useState(coupon.reported_valid_count);
  const [invalidCount, setInvalidCount] = useState(coupon.reported_invalid_count);

  const badge = verdictBadge(coupon.price_verdict);
  const prod = coupon.product;
  const origPrice = Number(prod?.current_price_mxn || 0);
  const finalPrice = Number(coupon.final_price_mxn ?? origPrice);
  const savedMXN = origPrice > finalPrice ? origPrice - finalPrice : 0;
  const msiMonths = prod?.msi_months || 0;
  const monthlyMsi = msiMonths > 0 && finalPrice > 0 ? finalPrice / msiMonths : 0;
  const tempScore = Math.max(
    10,
    Math.round(coupon.valid_clicks * 0.8 + validCount * 6 - invalidCount * 15)
  );

  const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL || "https://cazaprecio.mx";
  const waShareText = encodeURIComponent(
    `🔥 ¡Mira este ofertón en ${platformLabel(coupon.platform)}!\n` +
      `${coupon.ai_title_es}\n` +
      `💰 Queda en ${formatMXN(finalPrice)}${savedMXN > 0 ? ` (ahorras ${formatMXN(savedMXN)})` : ""}\n` +
      `${coupon.promo_code ? `🎟️ Código: ${coupon.promo_code}\n` : ""}` +
      `👉 Ver aquí: ${siteOrigin}/oferta/${coupon.slug}`
  );

  async function handleCopy() {
    if (!coupon.promo_code) return;
    try {
      await navigator.clipboard.writeText(coupon.promo_code);
      setCopied(true);
      setConfettiKey((k) => k + 1);
      setTimeout(() => setCopied(false), 2000);
      await apiFetch("/api/v1/events/copy", {
        method: "POST",
        body: JSON.stringify({ coupon_id: coupon.id, referrer_channel: "web" }),
      });
    } catch {
      // ignore clipboard errors in headless contexts
    }
  }

  async function handleFeedback(vote: "valid" | "invalid") {
    if (voted) return;
    setVoted(vote);
    if (vote === "valid") {
      setHeatBounce(true);
      setShowPlusHeat(true);
      setTimeout(() => setHeatBounce(false), 400);
      setTimeout(() => setShowPlusHeat(false), 850);
    }
    try {
      const res = await apiFetch<{
        reported_valid_count: number;
        reported_invalid_count: number;
      }>(`/api/v1/coupons/${coupon.id}/feedback`, {
        method: "POST",
        body: JSON.stringify({ vote }),
      });
      setValidCount(res.reported_valid_count);
      setInvalidCount(res.reported_invalid_count);
    } catch {
      setVoted(null);
    }
  }

  return (
    <article
      style={{ animationDelay: `${Math.min(index, 8) * 55}ms` }}
      className="animate-card-in group/card rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between gap-3"
    >
      <div className="space-y-2.5">
        {/* Top badges: Store + Community Heat + Discount % */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                coupon.platform === "amazon_mx"
                  ? "bg-slate-900 text-amber-300"
                  : "bg-yellow-300 text-slate-900"
              }`}
            >
              {platformLabel(coupon.platform)}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
            >
              {badge.label}
            </span>
            <span
              className={`relative inline-flex items-center rounded-full bg-orange-50 border border-orange-200 px-2 py-0.5 text-[11px] font-extrabold text-orange-700 ${
                heatBounce ? "animate-heat-pop" : ""
              }`}
            >
              🔥 {tempScore}°
              {showPlusHeat && (
                <span className="animate-float-up pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 text-[11px] font-black text-orange-600 whitespace-nowrap">
                  +6°🔥
                </span>
              )}
            </span>
          </div>
          <span className="shrink-0 rounded-lg bg-emerald-600 px-2 py-0.5 text-xs font-black text-white shadow-sm group-hover/card:scale-105 transition-transform">
            -{Math.round(Number(coupon.real_discount_pct))}%
          </span>
        </div>

        {/* Product Content */}
        <Link href={`/oferta/${coupon.slug}`} className="flex gap-3 group">
          {prod?.image_url && (
            <div className="h-24 w-24 rounded-xl overflow-hidden border border-slate-100 shrink-0 bg-slate-50">
              <img
                src={prod.image_url}
                alt={coupon.ai_title_es}
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-2 leading-snug">
              {coupon.ai_title_es}
            </h3>

            {/* MXN Final Price + Savings */}
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-xl font-black text-emerald-700 leading-none">
                {formatMXN(finalPrice)}
              </span>
              {origPrice > finalPrice && (
                <span className="text-xs text-slate-400 line-through">
                  {formatMXN(origPrice)}
                </span>
              )}
            </div>

            {savedMXN > 0 && (
              <div className="mt-1 text-[11px] font-bold text-emerald-700">
                Ahorras {formatMXN(savedMXN)} reales
              </div>
            )}

            {/* Mexican High-Conversion Signals: MSI Monthly & Prime/FULL */}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              {msiMonths > 0 && monthlyMsi > 0 && (
                <span className="inline-flex items-center rounded-md bg-emerald-50 text-emerald-800 px-1.5 py-0.5 font-semibold">
                  💳 {msiMonths} MSI de {formatMXN(Math.ceil(monthlyMsi))}/mes
                </span>
              )}
              {prod?.is_local_warehouse && (
                <span className="inline-flex items-center rounded-md bg-sky-50 text-sky-800 px-1.5 py-0.5 font-semibold">
                  {coupon.platform === "mercadolibre_mx"
                    ? "⚡ FULL · Llega mañana"
                    : "✓ Prime · Envío gratis"}
                </span>
              )}
              {coupon.stackable_clip_coupon_pct > 0 && (
                <span className="inline-flex items-center rounded-md bg-violet-50 text-violet-800 px-1.5 py-0.5 font-semibold">
                  +{coupon.stackable_clip_coupon_pct}% cupón en página
                </span>
              )}
            </div>
          </div>
        </Link>
      </div>

      {/* Actions */}
      <div className="space-y-2 pt-2.5 border-t border-slate-100">
        <div className="flex items-center gap-2">
          {coupon.promo_code && (
            <button
              type="button"
              onClick={handleCopy}
              className={`relative flex-1 rounded-xl border-2 border-dashed px-3 py-2 text-xs font-extrabold active:scale-95 transition-all duration-150 ${
                copied
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-emerald-500 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              }`}
            >
              {copied ? "✅ ¡Copiado!" : `🎟️ ${coupon.promo_code}`}
              {confettiKey > 0 && copied && (
                <span
                  key={confettiKey}
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  {CONFETTI_OFFSETS.map((pt, i) => (
                    <span
                      key={i}
                      className="confetti-dot"
                      style={
                        {
                          backgroundColor: pt.bg,
                          "--dx": pt.dx,
                          "--dy": pt.dy,
                        } as CSSProperties
                      }
                    />
                  ))}
                </span>
              )}
            </button>
          )}
          <a
            href={coupon.go_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 rounded-xl bg-slate-900 px-3 py-2.5 text-center text-xs font-extrabold text-white hover:bg-emerald-700 active:scale-95 transition-all duration-150"
          >
            Ir a la oferta →
          </a>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleFeedback("valid")}
              className={`active:scale-90 transition-transform hover:text-emerald-600 ${
                voted === "valid" ? "text-emerald-700 font-bold" : ""
              }`}
            >
              👍 Sirvió ({validCount})
            </button>
            <button
              type="button"
              onClick={() => handleFeedback("invalid")}
              className={`active:scale-90 transition-transform hover:text-rose-600 ${
                voted === "invalid" ? "text-rose-600 font-bold" : ""
              }`}
            >
              👎 Expiró ({invalidCount})
            </button>
          </div>
          <a
            href={`https://wa.me/?text=${waShareText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-emerald-700 hover:underline active:scale-95 transition-transform"
          >
            📲 Compartir WA
          </a>
        </div>
      </div>
    </article>
  );
}
