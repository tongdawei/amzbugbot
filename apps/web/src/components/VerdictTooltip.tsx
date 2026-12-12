"use client";

import { useEffect, useRef, useState } from "react";
import { useConsumerMotion } from "@/components/ConsumerMotionContext";
import { PriceVerdict, verdictBadge } from "@/lib/api";

const VERDICT_COPY: Record<PriceVerdict, string> = {
  historical_low: "Precio más bajo registrado en los últimos 90 días.",
  good_deal: "Por debajo del promedio real de los últimos 30 días.",
  inflated_warning: "Precio de lista inflado respecto a su historial reciente.",
  normal: "Dentro del rango de precio habitual en esta tienda.",
};

export function VerdictTooltip({
  verdict,
  size = "sm",
}: {
  verdict: PriceVerdict;
  size?: "sm" | "md";
}) {
  const badge = verdictBadge(verdict);
  const { isTooltipGroupWarm, markTooltipOpened, markTooltipClosed } = useConsumerMotion();
  const [open, setOpen] = useState(false);
  const [instant, setInstant] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (wasOpenRef.current) markTooltipClosed();
    };
  }, [markTooltipClosed]);

  function handleEnter() {
    if (timerRef.current) clearTimeout(timerRef.current);

    if (isTooltipGroupWarm()) {
      // Emil tooltip rule: skip delay & skip animation on subsequent adjacent tooltips
      setInstant(true);
      setOpen(true);
      if (!wasOpenRef.current) {
        wasOpenRef.current = true;
        markTooltipOpened();
      }
      return;
    }

    setInstant(false);
    timerRef.current = setTimeout(() => {
      setOpen(true);
      if (!wasOpenRef.current) {
        wasOpenRef.current = true;
        markTooltipOpened();
      }
    }, 260);
  }

  function handleLeave() {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      markTooltipClosed();
    }
    setOpen(false);
  }

  const sizeClass =
    size === "md" ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-[11px]";

  return (
    <span
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onFocus={handleEnter}
      onBlur={handleLeave}
      tabIndex={0}
      className="relative inline-flex focus:outline-none"
    >
      <span
        className={`inline-flex items-center rounded-md border font-semibold cursor-help ${sizeClass} ${badge.className}`}
      >
        {badge.label}
      </span>

      <span
        role="tooltip"
        data-open={open ? "true" : "false"}
        data-instant={instant ? "true" : "false"}
        className="emil-tooltip hidden sm:block absolute bottom-full left-1/2 mb-2 z-30 w-52 rounded-lg bg-ink px-2.5 py-1.5 text-center text-[11px] font-medium text-white shadow-lg shadow-ink/25 leading-snug"
      >
        {VERDICT_COPY[verdict]}
      </span>
    </span>
  );
}
