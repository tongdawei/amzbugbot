"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useConsumerMotion } from "@/components/ConsumerMotionContext";
import {
  FlameIcon,
  MessageCircleIcon,
  ScaleIcon,
  SearchIcon,
} from "@/components/Icons";

const NAV_ITEMS = [
  { href: "/", label: "Ofertas", shortLabel: "Ofertas", Icon: FlameIcon },
  { href: "/buscar", label: "Comparar tiendas", shortLabel: "Comparar", Icon: ScaleIcon },
  { href: "/verificar", label: "¿Descuento real?", shortLabel: "Verificar", Icon: SearchIcon },
];

function isRouteActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/oferta/");
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function ConsumerHeader() {
  const pathname = usePathname() || "/";
  const [scrolled, setScrolled] = useState(false);
  const { openAlertModal } = useConsumerMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-200 ${
        scrolled
          ? "bg-white/95 border-line shadow-[0_6px_20px_-14px_rgba(18,23,20,0.18)]"
          : "bg-white border-line"
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="logo-mark-link flex items-center gap-2.5 text-ink"
        >
          <span className="logo-mark inline-flex h-8 w-8 items-center justify-center rounded-lg bg-pine-800 text-citron-400 font-display text-base font-extrabold tracking-tight">
            %
          </span>
          <span className="font-display text-lg font-extrabold tracking-[-0.025em] leading-none flex items-center gap-1.5">
            <span>CazaPrecio</span>
            <span className="rounded bg-citron-400 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-ink">
              MX
            </span>
          </span>
        </Link>

        <nav
          aria-label="Navegación principal"
          className="hidden sm:flex items-center gap-1 text-sm font-semibold"
        >
          {NAV_ITEMS.map((item) => {
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`tactile-chip relative rounded-lg px-3.5 py-2 ${
                  active
                    ? "text-pine-800 font-bold"
                    : "text-ink-muted hover:text-ink hover:bg-paper"
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-3 -bottom-[10px] h-[2.5px] rounded-full bg-pine-800 transition-[opacity,transform] duration-200 ${
                    active ? "opacity-100 scale-x-100" : "opacity-0 scale-x-50"
                  }`}
                />
              </Link>
            );
          })}
          <button
            type="button"
            onClick={openAlertModal}
            className="tactile-btn btn-sheen ml-3 inline-flex items-center gap-1.5 rounded-lg bg-pine-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-pine-900"
          >
            <MessageCircleIcon size={14} className="text-citron-400" />
            <span>Alertas WhatsApp</span>
          </button>
        </nav>

        <button
          type="button"
          onClick={openAlertModal}
          className="tactile-btn sm:hidden inline-flex items-center gap-1.5 rounded-lg bg-pine-800 px-3 py-1.5 text-xs font-bold text-white"
        >
          <MessageCircleIcon size={14} className="text-citron-400" />
          <span>Alertas</span>
        </button>
      </div>
    </header>
  );
}

export function ConsumerBottomNav() {
  const pathname = usePathname() || "/";
  const { openAlertModal } = useConsumerMotion();

  return (
    <nav
      aria-label="Navegación móvil"
      className="sm:hidden fixed bottom-0 inset-x-0 z-30 border-t border-line bg-white/95 backdrop-blur-md grid grid-cols-4 h-14 text-[11px] font-semibold text-ink-muted shadow-[0_-4px_16px_-10px_rgba(18,23,20,0.16)]"
    >
      {NAV_ITEMS.map(({ href, shortLabel, Icon }) => {
        const active = isRouteActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`tactile-chip relative flex flex-col items-center justify-center gap-1 ${
              active ? "text-pine-800 font-bold" : "text-ink-muted"
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute top-0 h-0.5 w-8 rounded-full bg-pine-800 transition-[opacity,transform] duration-200 ${
                active ? "opacity-100 scale-x-100" : "opacity-0 scale-x-0"
              }`}
            />
            <Icon size={18} />
            <span className="leading-none">{shortLabel}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={openAlertModal}
        className="tactile-chip flex flex-col items-center justify-center gap-1 text-pine-800 font-bold"
      >
        <MessageCircleIcon size={18} />
        <span className="leading-none">WhatsApp</span>
      </button>
    </nav>
  );
}
