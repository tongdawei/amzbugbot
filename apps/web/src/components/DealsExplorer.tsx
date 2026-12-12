"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useConsumerMotion } from "@/components/ConsumerMotionContext";
import { CouponCard } from "@/components/CouponCard";
import {
  CreditCardIcon,
  FlameIcon,
  HeadphonesIcon,
  HomeSmartIcon,
  KitchenIcon,
  MessageCircleIcon,
  RotateCcwIcon,
  ZapIcon,
} from "@/components/Icons";
import { CouponCardData } from "@/lib/api";

const CATEGORIES = [
  { slug: "", label: "Todo", Icon: FlameIcon },
  { slug: "tecnologia", label: "3C y Celulares", Icon: HeadphonesIcon },
  { slug: "hogar-inteligente", label: "Hogar Inteligente", Icon: HomeSmartIcon },
  { slug: "electrodomesticos", label: "Cocina y Hogar", Icon: KitchenIcon },
];

const FILTER_STAGGER_MS = [0, 35, 65, 90, 110, 125];

export function DealsExplorer({
  initialItems,
  apiError,
  initialCategory = "",
  initialSort = "featured",
  initialPlatform = "",
  initialOnlyMsi = false,
  initialOnlyLocal = false,
}: {
  initialItems: CouponCardData[];
  apiError: boolean;
  initialCategory?: string;
  initialSort?: string;
  initialPlatform?: string;
  initialOnlyMsi?: boolean;
  initialOnlyLocal?: boolean;
}) {
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState<"featured" | "discount">(
    initialSort === "discount" ? "discount" : "featured"
  );
  const [platform, setPlatform] = useState(initialPlatform);
  const [onlyMsi, setOnlyMsi] = useState(initialOnlyMsi);
  const [onlyLocal, setOnlyLocal] = useState(initialOnlyLocal);
  const [filterTick, setFilterTick] = useState(0);

  const { openAlertModal } = useConsumerMotion();

  const catContainerRef = useRef<HTMLDivElement | null>(null);
  const catBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [catPill, setCatPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const sortContainerRef = useRef<HTMLDivElement | null>(null);
  const sortBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [sortPill, setSortPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const measureIndicators = useCallback(() => {
    const activeCatBtn = catBtnRefs.current[category || "all"];
    if (activeCatBtn && catContainerRef.current) {
      setCatPill({
        left: activeCatBtn.offsetLeft,
        width: activeCatBtn.offsetWidth,
        ready: true,
      });
    }
    const activeSortBtn = sortBtnRefs.current[sort];
    if (activeSortBtn && sortContainerRef.current) {
      setSortPill({
        left: activeSortBtn.offsetLeft,
        width: activeSortBtn.offsetWidth,
        ready: true,
      });
    }
  }, [category, sort]);

  useLayoutEffect(() => {
    measureIndicators();
  }, [measureIndicators]);

  useEffect(() => {
    window.addEventListener("resize", measureIndicators);
    return () => window.removeEventListener("resize", measureIndicators);
  }, [measureIndicators]);

  useEffect(() => {
    if (filterTick === 0) return;
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (sort !== "featured") params.set("sort", sort);
    if (platform) params.set("platform", platform);
    if (onlyMsi) params.set("msi", "1");
    if (onlyLocal) params.set("local", "1");
    const qs = params.toString();
    const nextUrl = qs ? `/?${qs}` : "/";
    window.history.replaceState(null, "", nextUrl);
  }, [category, sort, platform, onlyMsi, onlyLocal, filterTick]);

  const filteredItems = useMemo(() => {
    const list = initialItems.filter((c) => {
      if (category && c.product?.category_slug !== category) return false;
      if (platform && c.platform !== platform) return false;
      if (onlyMsi && (!c.product || c.product.msi_months <= 0)) return false;
      if (onlyLocal && (!c.product || !c.product.is_local_warehouse)) return false;
      return true;
    });

    if (sort === "discount") {
      return [...list].sort(
        (a, b) => Number(b.real_discount_pct || 0) - Number(a.real_discount_pct || 0)
      );
    }
    return list;
  }, [initialItems, category, platform, onlyMsi, onlyLocal, sort]);

  const hasActiveFilters = Boolean(category || platform || onlyMsi || onlyLocal || sort !== "featured");

  function clearFilters() {
    setCategory("");
    setSort("featured");
    setPlatform("");
    setOnlyMsi(false);
    setOnlyLocal(false);
    setFilterTick((t) => t + 1);
  }

  return (
    <div className="space-y-6">
      {/* Section Header + Filter Ledger */}
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-ink leading-tight">
              Cupones verificados hoy
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Filtra por tienda, envío rápido o meses sin intereses.
            </p>
          </div>
          <span className="rounded-md bg-white border border-line px-2.5 py-1 text-xs font-bold text-ink-muted tabular-nums">
            {filteredItems.length} {filteredItems.length === 1 ? "oferta activa" : "ofertas activas"}
          </span>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-2.5">
          {/* Category tabs with interruptible sliding indicator */}
          <div
            ref={catContainerRef}
            role="tablist"
            aria-label="Categorías de ofertas"
            className="relative inline-flex items-center gap-1 overflow-x-auto rounded-xl bg-white p-1 border border-line"
          >
            {catPill.ready && (
              <span
                aria-hidden="true"
                style={{
                  width: `${catPill.width}px`,
                  transform: `translateX(${catPill.left}px)`,
                }}
                className="emil-tab-indicator pointer-events-none absolute top-1 bottom-1 left-0 rounded-lg bg-pine-800"
              />
            )}
            {CATEGORIES.map(({ slug, label, Icon }) => {
              const active = category === slug;
              const key = slug || "all";
              return (
                <button
                  key={key}
                  ref={(el) => {
                    catBtnRefs.current[key] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setCategory(slug);
                    setFilterTick((t) => t + 1);
                  }}
                  className={`tactile-chip relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition-colors duration-150 ${
                    active
                      ? catPill.ready
                        ? "text-white"
                        : "bg-pine-800 text-white"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  <Icon
                    size={13}
                    className={active ? "text-citron-400" : "text-ink-subtle"}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Sort segmented control */}
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span className="hidden sm:inline font-medium">Orden:</span>
            <div
              ref={sortContainerRef}
              role="group"
              aria-label="Ordenar ofertas"
              className="relative inline-flex items-center rounded-xl bg-white p-1 border border-line"
            >
              {sortPill.ready && (
                <span
                  aria-hidden="true"
                  style={{
                    width: `${sortPill.width}px`,
                    transform: `translateX(${sortPill.left}px)`,
                  }}
                  className="emil-tab-indicator pointer-events-none absolute top-1 bottom-1 left-0 rounded-lg bg-pine-50 border border-pine-200"
                />
              )}
              <button
                ref={(el) => {
                  sortBtnRefs.current.featured = el;
                }}
                type="button"
                aria-pressed={sort === "featured"}
                onClick={() => {
                  setSort("featured");
                  setFilterTick((t) => t + 1);
                }}
                className={`tactile-chip relative z-10 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors duration-150 ${
                  sort === "featured"
                    ? sortPill.ready
                      ? "font-bold text-pine-900"
                      : "bg-pine-50 font-bold text-pine-900"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <FlameIcon
                  size={13}
                  className={sort === "featured" ? "text-chili-600" : "text-ink-subtle"}
                />
                <span>Más calientes</span>
              </button>
              <button
                ref={(el) => {
                  sortBtnRefs.current.discount = el;
                }}
                type="button"
                aria-pressed={sort === "discount"}
                onClick={() => {
                  setSort("discount");
                  setFilterTick((t) => t + 1);
                }}
                className={`tactile-chip relative z-10 rounded-lg px-2.5 py-1 transition-colors duration-150 ${
                  sort === "discount"
                    ? sortPill.ready
                      ? "font-bold text-pine-900"
                      : "bg-pine-50 font-bold text-pine-900"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Mayor % OFF
              </button>
            </div>
          </div>
        </div>

        {/* Mexican shopper filter toggles */}
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-xs">
          <button
            type="button"
            aria-pressed={onlyMsi}
            onClick={() => {
              setOnlyMsi((v) => !v);
              setFilterTick((t) => t + 1);
            }}
            className={`tactile-chip inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold border ${
              onlyMsi
                ? "bg-ink text-white border-ink"
                : "bg-white text-ink-muted border-line hover:border-line-strong hover:text-ink"
            }`}
          >
            <CreditCardIcon size={13} className={onlyMsi ? "text-citron-400" : "text-ink-subtle"} />
            <span>Solo con MSI</span>
          </button>
          <button
            type="button"
            aria-pressed={onlyLocal}
            onClick={() => {
              setOnlyLocal((v) => !v);
              setFilterTick((t) => t + 1);
            }}
            className={`tactile-chip inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold border ${
              onlyLocal
                ? "bg-ink text-white border-ink"
                : "bg-white text-ink-muted border-line hover:border-line-strong hover:text-ink"
            }`}
          >
            <ZapIcon size={13} className={onlyLocal ? "text-citron-400" : "text-ink-subtle"} />
            <span>Envío Local (Prime / FULL)</span>
          </button>
          <button
            type="button"
            aria-pressed={platform === "amazon_mx"}
            onClick={() => {
              setPlatform((p) => (p === "amazon_mx" ? "" : "amazon_mx"));
              setFilterTick((t) => t + 1);
            }}
            className={`tactile-chip rounded-lg px-3 py-1.5 font-semibold border ${
              platform === "amazon_mx"
                ? "bg-ink text-amber-300 border-ink"
                : "bg-white text-ink-muted border-line hover:border-line-strong hover:text-ink"
            }`}
          >
            Amazon MX
          </button>
          <button
            type="button"
            aria-pressed={platform === "mercadolibre_mx"}
            onClick={() => {
              setPlatform((p) => (p === "mercadolibre_mx" ? "" : "mercadolibre_mx"));
              setFilterTick((t) => t + 1);
            }}
            className={`tactile-chip rounded-lg px-3 py-1.5 font-semibold border ${
              platform === "mercadolibre_mx"
                ? "bg-[#FFE600] text-ink border-[#E5CE00]"
                : "bg-white text-ink-muted border-line hover:border-line-strong hover:text-ink"
            }`}
          >
            Mercado Libre
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="tactile-chip inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold text-ink-muted hover:bg-white hover:text-ink"
            >
              <RotateCcwIcon size={12} />
              <span>Limpiar</span>
            </button>
          )}
        </div>
      </section>

      {/* Spacious 2-Column Editorial Coupon Ticket Grid */}
      {apiError ? (
        <div className="emil-list-item rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          No pudimos cargar las ofertas en este momento. Intenta recargar en unos segundos.
        </div>
      ) : filteredItems.length === 0 ? (
        <div
          key={`empty-${filterTick}`}
          className="emil-list-item rounded-2xl border border-line bg-white p-10 text-center space-y-3"
        >
          <p className="text-sm text-ink-muted">
            No hay ofertas que coincidan con esa combinación de filtros.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="tactile-btn inline-flex items-center gap-1.5 rounded-xl bg-pine-800 px-4 py-2 text-xs font-bold text-white hover:bg-pine-900"
          >
            <RotateCcwIcon size={13} />
            <span>Mostrar todas las ofertas</span>
          </button>
        </div>
      ) : (
        <section
          key={filterTick > 0 ? `grid-${filterTick}` : "grid-initial"}
          className="grid grid-cols-1 md:grid-cols-2 gap-5"
        >
          {filteredItems.map((coupon, idx) =>
            filterTick > 0 ? (
              <div
                key={coupon.id}
                style={{ animationDelay: `${FILTER_STAGGER_MS[idx] ?? 125}ms` }}
                className="emil-list-item h-full"
              >
                <CouponCard coupon={coupon} index={idx} disableInitialReveal />
              </div>
            ) : (
              <CouponCard key={coupon.id} coupon={coupon} index={idx} />
            )
          )}
        </section>
      )}

      {/* Quiet Architectural WhatsApp Close (no ALL-CAPS eyebrow, no → chrome) */}
      <section
        id="whatsapp-canal"
        className="pine-hero-field rounded-2xl p-6 sm:p-8 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 border border-pine-900"
      >
        <div className="space-y-1.5 max-w-xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-citron-400">
            <MessageCircleIcon size={14} />
            <span>Canal gratuito de WhatsApp</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-[-0.02em] leading-snug text-balance">
            Recibe errores de precio y cupones de liquidación antes de que se agoten.
          </h2>
          <p className="text-xs sm:text-sm text-pine-100/90 leading-relaxed">
            Solo enviamos rebajas verificadas contra el historial de 90 días en Amazon MX y Mercado Libre. Sin spam.
          </p>
        </div>
        <button
          type="button"
          onClick={openAlertModal}
          className="tactile-btn btn-sheen shrink-0 inline-flex items-center gap-2 rounded-xl bg-citron-400 px-5 py-3 font-display text-sm font-extrabold text-ink hover:bg-citron-300"
        >
          <MessageCircleIcon size={15} />
          <span>Configurar alertas</span>
        </button>
      </section>
    </div>
  );
}
