"use client";

import { CSSProperties, useEffect, useRef, useState } from "react";
import { useConsumerMotion } from "@/components/ConsumerMotionContext";
import { CheckIcon, LinkIcon, MessageCircleIcon, ShareIcon } from "@/components/Icons";

export function SharePopover({
  waHref,
  shareUrl,
  label = "Compartir",
  align = "right",
}: {
  waHref: string;
  shareUrl: string;
  label?: string;
  align?: "right" | "left";
}) {
  const [open, setOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { pushToast } = useConsumerMotion();

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const el = document.createElement("textarea");
      el.value = shareUrl;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      try {
        document.execCommand("copy");
      } catch {
        // ignore
      }
      document.body.removeChild(el);
    }

    setLinkCopied(true);
    pushToast("Enlace copiado", "Compártelo en WhatsApp o con tus amigos");
    setTimeout(() => {
      setLinkCopied(false);
      setOpen(false);
    }, 650);
  }

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`tactile-chip inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold ${
          open
            ? "bg-pine-50 text-pine-900"
            : "text-pine-800 hover:bg-pine-50"
        }`}
      >
        <ShareIcon size={12} />
        <span>{label}</span>
      </button>

      {/* Origin-aware popover: scales from bottom-right trigger corner, never from center */}
      <div
        role="menu"
        data-open={open ? "true" : "false"}
        style={
          {
            "--popover-origin": align === "right" ? "bottom right" : "bottom left",
          } as CSSProperties
        }
        className={`emil-popover absolute bottom-full mb-2 z-30 w-48 rounded-xl border border-line bg-white p-1.5 shadow-xl shadow-ink/12 ${
          align === "right" ? "right-0" : "left-0"
        }`}
      >
        <a
          role="menuitem"
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setOpen(false)}
          className="tactile-chip flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-ink hover:bg-pine-50 hover:text-pine-900"
        >
          <MessageCircleIcon size={14} className="text-pine-800" />
          <span>Enviar por WhatsApp</span>
        </a>
        <button
          role="menuitem"
          type="button"
          onClick={handleCopyLink}
          className="tactile-chip flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-ink hover:bg-paper"
        >
          {linkCopied ? (
            <CheckIcon size={14} strokeWidth={2.5} className="animate-check-draw text-pine-800" />
          ) : (
            <LinkIcon size={14} className="text-ink-muted" />
          )}
          <span>{linkCopied ? "¡Enlace copiado!" : "Copiar enlace"}</span>
        </button>
      </div>
    </div>
  );
}
