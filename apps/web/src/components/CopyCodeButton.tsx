"use client";

import { useEffect, useRef, useState } from "react";
import { useConsumerMotion } from "@/components/ConsumerMotionContext";
import { CheckIcon, CopyIcon, TicketIcon } from "@/components/Icons";
import { apiFetch } from "@/lib/api";

type CopyVariant = "card" | "compact" | "hero";

export function CopyCodeButton({
  code,
  couponId,
  variant = "card",
  prefix,
  onCopied,
  className = "",
}: {
  code: string;
  couponId?: string;
  variant?: CopyVariant;
  prefix?: string;
  onCopied?: () => void | Promise<void>;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { pushToast } = useConsumerMotion();

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  async function handleCopy() {
    // 0ms immediate visual state transition (zero setTimeout lag!)
    setCopied(true);
    setFlashKey((k) => k + 1);
    pushToast(`Código ${code} copiado`, "Pégalo al finalizar tu compra en la tienda");

    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = setTimeout(() => {
      setCopied(false);
    }, 1900);

    // Clipboard write runs non-blocking after visual feedback starts
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const input = document.createElement("textarea");
      input.value = code;
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand("copy");
      } catch {
        // ignore
      }
      document.body.removeChild(input);
    }

    if (couponId) {
      apiFetch("/api/v1/events/copy", {
        method: "POST",
        body: JSON.stringify({ coupon_id: couponId, referrer_channel: "web" }),
      }).catch(() => {});
    }

    if (onCopied) {
      Promise.resolve(onCopied()).catch(() => {});
    }
  }

  const sizeStyles: Record<CopyVariant, string> = {
    card: "flex-1 rounded-xl border-2 border-dashed px-3 py-2 text-xs font-extrabold",
    compact: "shrink-0 rounded-lg border border-dashed px-2.5 py-1.5 text-[11px] font-extrabold",
    hero: "rounded-xl border-2 border-dashed px-5 py-3 text-sm font-extrabold",
  };

  const stateStyles = copied
    ? "border-pine-800 bg-pine-800 text-white shadow-sm shadow-pine-950/20"
    : "border-pine-700/45 bg-pine-50 text-pine-900 hover:bg-pine-100 hover:border-pine-700";

  const iconSize = variant === "compact" ? 12 : variant === "hero" ? 16 : 14;
  const idleText = prefix ? `${prefix} ${code}` : code;
  const copiedText = variant === "compact" ? "Copiado" : "¡Copiado!";

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copiar código ${code}`}
      title={copied ? "Código copiado" : `Haz clic para copiar ${code}`}
      className={`tactile-btn relative inline-grid place-items-center overflow-hidden select-none ${sizeStyles[variant]} ${stateStyles} ${className}`}
    >
      {/* Dual stacked layers in same grid cell -> zero layout width shift */}
      <span
        data-copied={copied ? "true" : "false"}
        className="copy-layer copy-layer-idle col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5 tabular-nums whitespace-nowrap"
      >
        {variant === "compact" ? (
          <CopyIcon size={iconSize} className="text-pine-700" />
        ) : (
          <TicketIcon size={iconSize} className="text-pine-700" />
        )}
        <span>{idleText}</span>
      </span>

      <span
        data-copied={copied ? "true" : "false"}
        aria-hidden={!copied}
        className="copy-layer copy-layer-done col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
      >
        <CheckIcon
          key={flashKey}
          size={iconSize}
          strokeWidth={2.5}
          className={copied ? "animate-check-draw text-citron-400" : "text-citron-400"}
        />
        <span>{copiedText}</span>
      </span>

      {/* Soft single sheen sweep across the button on copy */}
      {flashKey > 0 && copied && (
        <span key={flashKey} aria-hidden="true" className="copy-sheen-flash" />
      )}
    </button>
  );
}
