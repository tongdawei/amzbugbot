"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useConsumerMotion } from "@/components/ConsumerMotionContext";
import { CopyCodeButton } from "@/components/CopyCodeButton";
import {
  CheckIcon,
  CreditCardIcon,
  FlameIcon,
  TagIcon,
  ThumbDownIcon,
  ThumbUpIcon,
  ZapIcon,
} from "@/components/Icons";
import { RevealCard } from "@/components/RevealCard";
import { RollingNumber } from "@/components/RollingNumber";
import { SharePopover } from "@/components/SharePopover";
import { VerdictTooltip } from "@/components/VerdictTooltip";
import {
  apiFetch,
  CouponCardData,
  formatMXN,
  platformLabel,
} from "@/lib/api";

function VoteBurstSvg({ color = "#0A5C43" }: { color?: string }) {
  return (
    <svg
      width="34"
      height="34"
      viewBox="0 0 34 34"
      aria-hidden="true"
      className="animate-vote-burst pointer-events-none absolute left-1/2 top-1/2 -ml-[17px] -mt-[17px] overflow-visible"
    >
      <circle cx="17" cy="17" r="10.5" fill="none" stroke={color} strokeWidth="1.25" opacity="0.55" />
      <g stroke={color} strokeWidth="1.7" strokeLinecap="round">
        <line x1="17" y1="2.5" x2="17" y2="5.5" />
        <line x1="27.2" y1="6.8" x2="25.1" y2="8.9" />
        <line x1="31.5" y1="17" x2="28.5" y2="17" />
        <line x1="6.8" y1="6.8" x2="8.9" y2="8.9" />
        <line x1="2.5" y1="17" x2="5.5" y2="17" />
        <line x1="17" y1="28.5" x2="17" y2="31.5" />
      </g>
    </svg>
  );
}

export function CouponCard({
  coupon,
  index = 0,
  disableInitialReveal = false,
}: {
  coupon: CouponCardData;
  index?: number;
  disableInitialReveal?: boolean;
}) {
  const [voted, setVoted] = useState<"valid" | "invalid" | null>(null);
  const [voteAnimKey, setVoteAnimKey] = useState(0);
  const [reclickPulse, setReclickPulse] = useState(false);
  const [heatBounce, setHeatBounce] = useState(false);
  const [showPlusOne, setShowPlusOne] = useState(false);
  const [validCount, setValidCount] = useState(coupon.reported_valid_count);
  const [invalidCount, setInvalidCount] = useState(coupon.reported_invalid_count);
  const { pushToast } = useConsumerMotion();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(`cp_vote_${coupon.id}`);
      if (saved === "valid" || saved === "invalid") {
        setVoted(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, [coupon.id]);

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
  const shareUrl = `${siteOrigin}/oferta/${coupon.slug}`;
  const waShareText = encodeURIComponent(
    `Mira este ofertón en ${platformLabel(coupon.platform)}:\n` +
      `${coupon.ai_title_es}\n` +
      `Queda en ${formatMXN(finalPrice)}${savedMXN > 0 ? ` (ahorras ${formatMXN(savedMXN)})` : ""}\n` +
      `${coupon.promo_code ? `Código: ${coupon.promo_code}\n` : ""}` +
      `Ver aquí: ${shareUrl}`
  );

  async function handleFeedback(vote: "valid" | "invalid") {
    if (voted) {
      if (voted === vote) {
        setReclickPulse(true);
        setTimeout(() => setReclickPulse(false), 260);
      }
      return;
    }

    const prevValid = validCount;
    const prevInvalid = invalidCount;

    setVoted(vote);
    setVoteAnimKey((k) => k + 1);

    if (vote === "valid") {
      setValidCount((c) => c + 1);
      setHeatBounce(true);
      setShowPlusOne(true);
      pushToast("Voto registrado", "Gracias por confirmar que este cupón funciona");
      setTimeout(() => setHeatBounce(false), 320);
      setTimeout(() => setShowPlusOne(false), 740);
    } else {
      setInvalidCount((c) => c + 1);
      pushToast("Reporte recibido", "Revisaremos si este cupón sigue activo");
    }

    try {
      window.localStorage.setItem(`cp_vote_${coupon.id}`, vote);
    } catch {
      // ignore storage errors
    }

    try {
      const res = await apiFetch<{
        reported_valid_count: number;
        reported_invalid_count: number;
      }>(`/api/v1/coupons/${coupon.id}/feedback`, {
        method: "POST",
        body: JSON.stringify({ vote }),
      });
      if (
        res.reported_valid_count !== (vote === "valid" ? prevValid + 1 : prevValid) ||
        res.reported_invalid_count !== (vote === "invalid" ? prevInvalid + 1 : prevInvalid)
      ) {
        setTimeout(() => {
          setValidCount(res.reported_valid_count);
          setInvalidCount(res.reported_invalid_count);
        }, 520);
      }
    } catch {
      setVoted(null);
      setValidCount(prevValid);
      setInvalidCount(prevInvalid);
    }
  }

  const cardBody = (
    <article className="card-shell h-full">
      <div className="card-surface h-full rounded-2xl border border-line bg-white p-4 sm:p-5 flex flex-col justify-between gap-4 overflow-hidden">
        <div className="space-y-3.5">
          {/* Top Ticket Rail: Store + Verdict + Community Heat + Citron Price-Tag Discount */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold tracking-tight ${
                  coupon.platform === "amazon_mx"
                    ? "bg-ink text-amber-300"
                    : "bg-[#FFE600] text-ink"
                }`}
              >
                {platformLabel(coupon.platform)}
              </span>
              <VerdictTooltip verdict={coupon.price_verdict} />
              <span
                className={`relative inline-flex items-center gap-1 rounded-md bg-chili-50 border border-chili-200 px-2 py-0.5 text-[11px] font-bold text-chili-700 tabular-nums ${
                  heatBounce ? "animate-heat-pop" : ""
                }`}
              >
                <FlameIcon size={12} className="text-chili-600" />
                <RollingNumber value={tempScore} suffix="°" />
              </span>
            </div>

            <span className="card-discount-pill shrink-0 rounded-md bg-citron-400 border border-pine-800/15 px-2.5 py-0.5 font-display text-xs font-extrabold text-ink tabular-nums">
              -{Math.round(Number(coupon.real_discount_pct))}%
            </span>
          </div>

          {/* Product Content */}
          <Link href={`/oferta/${coupon.slug}`} className="flex gap-4 group">
            {prod?.image_url && (
              <div className="h-24 w-24 sm:h-28 sm:w-28 rounded-xl overflow-hidden border border-line shrink-0 bg-paper">
                <img
                  src={prod.image_url}
                  alt={coupon.ai_title_es}
                  className="card-image-zoom h-full w-full object-cover"
                />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="text-[15px] font-bold text-ink group-hover:text-pine-800 transition-colors duration-150 line-clamp-2 leading-snug">
                {coupon.ai_title_es}
              </h3>

              {/* MXN Final Price + Savings */}
              <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 tabular-nums">
                <span className="font-display text-2xl font-extrabold tracking-[-0.02em] text-pine-800 leading-none">
                  {formatMXN(finalPrice)}
                </span>
                {origPrice > finalPrice && (
                  <span className="text-xs text-ink-subtle line-through">
                    {formatMXN(origPrice)}
                  </span>
                )}
              </div>

              {savedMXN > 0 && (
                <div className="mt-1 text-xs font-semibold text-pine-700 tabular-nums">
                  Ahorras {formatMXN(savedMXN)} reales
                </div>
              )}

              {/* Mexican High-Conversion Signals: MSI Monthly & Prime/FULL */}
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                {msiMonths > 0 && monthlyMsi > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-paper border border-line text-ink px-2 py-0.5 font-semibold tabular-nums">
                    <CreditCardIcon size={12} className="text-pine-700" />
                    <span>
                      {msiMonths} MSI de {formatMXN(Math.ceil(monthlyMsi))}/mes
                    </span>
                  </span>
                )}
                {prod?.is_local_warehouse && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-pine-50 text-pine-900 px-2 py-0.5 font-semibold">
                    {coupon.platform === "mercadolibre_mx" ? (
                      <>
                        <ZapIcon size={12} className="text-pine-700" />
                        <span>FULL · Llega mañana</span>
                      </>
                    ) : (
                      <>
                        <CheckIcon size={12} strokeWidth={2.4} className="text-pine-700" />
                        <span>Prime gratis</span>
                      </>
                    )}
                  </span>
                )}
                {coupon.stackable_clip_coupon_pct > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-citron-200/60 text-ink px-2 py-0.5 font-semibold tabular-nums">
                    <TagIcon size={11} className="text-pine-800" />
                    <span>+{coupon.stackable_clip_coupon_pct}% cupón en página</span>
                  </span>
                )}
              </div>
            </div>
          </Link>
        </div>

        {/* Detachable Coupon Stub (Physical Ticket Tear Line) */}
        <div className="ticket-tear-line pt-3.5 space-y-2.5">
          <div className="flex items-center gap-2">
            {coupon.promo_code && (
              <CopyCodeButton code={coupon.promo_code} couponId={coupon.id} variant="card" />
            )}
            <a
              href={coupon.go_url}
              target="_blank"
              rel="noopener noreferrer"
              className="tactile-btn flex-1 inline-flex items-center justify-center rounded-xl bg-ink px-3.5 py-2.5 text-center text-xs font-bold text-white hover:bg-pine-800"
            >
              Ir a {platformLabel(coupon.platform)}
            </a>
          </div>

          {/* Tactile Pill Vote Bar + Origin-Aware Share Popover */}
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 tabular-nums">
              <button
                type="button"
                onClick={() => handleFeedback("valid")}
                aria-pressed={voted === "valid"}
                className={`tactile-chip relative inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${
                  voted === "valid"
                    ? `border-pine-600/40 bg-pine-50 text-pine-900 font-bold ${reclickPulse ? "animate-gentle-pulse" : ""}`
                    : voted === "invalid"
                      ? "border-line bg-paper text-ink-subtle cursor-default"
                      : "border-line bg-white text-ink-muted hover:border-pine-600/50 hover:bg-pine-50/70 hover:text-pine-800"
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <ThumbUpIcon
                    key={voted === "valid" ? `up-${voteAnimKey}` : "up-idle"}
                    filled={voted === "valid"}
                    className={
                      voted === "valid" && voteAnimKey > 0
                        ? "animate-thumb-pop text-pine-800"
                        : voted === "valid"
                          ? "text-pine-800"
                          : ""
                    }
                  />
                  {voted === "valid" && voteAnimKey > 0 && (
                    <VoteBurstSvg key={`burst-${voteAnimKey}`} color="#0A5C43" />
                  )}
                </span>
                <span>Sirvió</span>
                <span className="inline-flex h-4 items-center rounded-full bg-black/[0.045] px-1.5 text-[10px] font-bold">
                  <RollingNumber value={validCount} />
                </span>
                {showPlusOne && (
                  <span
                    aria-hidden="true"
                    className="animate-float-up pointer-events-none absolute -top-3 left-1/2 text-[10px] font-black text-pine-800 whitespace-nowrap tabular-nums"
                  >
                    +1
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleFeedback("invalid")}
                aria-pressed={voted === "invalid"}
                className={`tactile-chip relative inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${
                  voted === "invalid"
                    ? `border-chili-200 bg-chili-50 text-chili-700 font-bold ${reclickPulse ? "animate-gentle-pulse" : ""}`
                    : voted === "valid"
                      ? "border-line bg-paper text-ink-subtle cursor-default"
                      : "border-line bg-white text-ink-muted hover:border-chili-200 hover:bg-chili-50/70 hover:text-chili-700"
                }`}
              >
                <ThumbDownIcon
                  key={voted === "invalid" ? `down-${voteAnimKey}` : "down-idle"}
                  filled={voted === "invalid"}
                  className={
                    voted === "invalid" && voteAnimKey > 0
                      ? "animate-thumb-down text-chili-600"
                      : voted === "invalid"
                        ? "text-chili-600"
                        : ""
                  }
                />
                <span>Expiró</span>
                <span className="inline-flex h-4 items-center rounded-full bg-black/[0.045] px-1.5 text-[10px] font-bold">
                  <RollingNumber value={invalidCount} />
                </span>
              </button>
            </div>

            <SharePopover
              waHref={`https://wa.me/?text=${waShareText}`}
              shareUrl={shareUrl}
            />
          </div>
        </div>
      </div>
    </article>
  );

  if (disableInitialReveal) return cardBody;
  return <RevealCard index={index}>{cardBody}</RevealCard>;
}
