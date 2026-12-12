"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  BellIcon,
  CheckIcon,
  FlameIcon,
  HeadphonesIcon,
  HomeSmartIcon,
  KitchenIcon,
  MessageCircleIcon,
  XIcon,
} from "@/components/Icons";

type ToastTone = "success" | "info";

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  tone: ToastTone;
  mounted: boolean;
  exiting: boolean;
}

interface ConsumerMotionContextValue {
  pushToast: (title: string, description?: string, tone?: ToastTone) => void;
  openAlertModal: () => void;
  closeAlertModal: () => void;
  isTooltipGroupWarm: () => boolean;
  markTooltipOpened: () => void;
  markTooltipClosed: () => void;
}

const ConsumerMotionContext = createContext<ConsumerMotionContextValue | null>(null);

const ALERT_TOPICS = [
  { id: "all", label: "Errores de precio", Icon: FlameIcon },
  { id: "tecnologia", label: "3C y Celulares", Icon: HeadphonesIcon },
  { id: "hogar-inteligente", label: "Hogar Inteligente", Icon: HomeSmartIcon },
  { id: "electrodomesticos", label: "Cocina y Hogar", Icon: KitchenIcon },
];

export function ConsumerMotionProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [toastHovered, setToastHovered] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalRendered, setModalRendered] = useState(false);
  const [selectedTopics, setSelectedTopics] = useState<string[]>(["all", "tecnologia"]);

  const toastSeqRef = useRef(0);
  const toastHoveredRef = useRef(false);
  const timersRef = useRef<Map<number, { remaining: number; startedAt: number; id: ReturnType<typeof setTimeout> | null }>>(
    new Map()
  );

  // Emil tooltip-group warm state (skip delay & animation on adjacent hovers)
  const tooltipOpenCountRef = useRef(0);
  const tooltipLastClosedRef = useRef(0);

  useEffect(() => {
    toastHoveredRef.current = toastHovered;
  }, [toastHovered]);

  const dismissToast = useCallback((id: number) => {
    const entry = timersRef.current.get(id);
    if (entry?.id) clearTimeout(entry.id);
    timersRef.current.delete(id);

    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 240);
  }, []);

  const scheduleTimer = useCallback(
    (id: number, delay: number) => {
      const existing = timersRef.current.get(id);
      if (existing?.id) clearTimeout(existing.id);

      const timerId = setTimeout(() => {
        dismissToast(id);
      }, delay);

      timersRef.current.set(id, {
        remaining: delay,
        startedAt: Date.now(),
        id: timerId,
      });
    },
    [dismissToast]
  );

  const pauseAllTimers = useCallback(() => {
    const now = Date.now();
    timersRef.current.forEach((entry, id) => {
      if (entry.id) {
        clearTimeout(entry.id);
        const elapsed = now - entry.startedAt;
        timersRef.current.set(id, {
          remaining: Math.max(400, entry.remaining - elapsed),
          startedAt: now,
          id: null,
        });
      }
    });
  }, []);

  const resumeAllTimers = useCallback(() => {
    timersRef.current.forEach((entry, id) => {
      if (!entry.id) {
        scheduleTimer(id, entry.remaining);
      }
    });
  }, [scheduleTimer]);

  // Sonner principle #4: Pause toast timers when tab is hidden
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) pauseAllTimers();
      else if (!toastHoveredRef.current) resumeAllTimers();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [pauseAllTimers, resumeAllTimers]);

  const pushToast = useCallback(
    (title: string, description?: string, tone: ToastTone = "success") => {
      const id = ++toastSeqRef.current;
      setToasts((prev) => [
        ...prev.slice(-2),
        { id, title, description, tone, mounted: false, exiting: false },
      ]);

      // Two rAF ticks ensure the initial translateY(100%) style paints before transitioning in
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, mounted: true } : t)));
        });
      });

      if (!toastHoveredRef.current && !document.hidden) {
        scheduleTimer(id, 3200);
      } else {
        timersRef.current.set(id, { remaining: 3200, startedAt: Date.now(), id: null });
      }
    },
    [scheduleTimer]
  );

  const openAlertModal = useCallback(() => {
    setModalRendered(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setModalOpen(true));
    });
  }, []);

  const closeAlertModal = useCallback(() => {
    setModalOpen(false);
    setTimeout(() => setModalRendered(false), 180);
  }, []);

  // Escape key closes modal immediately
  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAlertModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, closeAlertModal]);

  const isTooltipGroupWarm = useCallback(() => {
    return tooltipOpenCountRef.current > 0 || Date.now() - tooltipLastClosedRef.current < 380;
  }, []);

  const markTooltipOpened = useCallback(() => {
    tooltipOpenCountRef.current += 1;
  }, []);

  const markTooltipClosed = useCallback(() => {
    tooltipOpenCountRef.current = Math.max(0, tooltipOpenCountRef.current - 1);
    tooltipLastClosedRef.current = Date.now();
  }, []);

  function toggleTopic(id: string) {
    setSelectedTopics((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((t) => t !== id) : prev) : [...prev, id]
    );
  }

  function handleJoinChannel() {
    closeAlertModal();
    pushToast("Canal de WhatsApp listo", "Alertas en vivo de Amazon MX y Mercado Libre");
  }

  return (
    <ConsumerMotionContext.Provider
      value={{
        pushToast,
        openAlertModal,
        closeAlertModal,
        isTooltipGroupWarm,
        markTooltipOpened,
        markTooltipClosed,
      }}
    >
      {children}

      {/* Centered Modal (Emil rule: modals keep transform-origin: center, enter scale(0.95) 230ms, exit 160ms) */}
      {modalRendered && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wa-modal-title"
          data-open={modalOpen ? "true" : "false"}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAlertModal();
          }}
          className="emil-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-[2px] p-4"
        >
          <div className="emil-modal-panel w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl shadow-pine-950/20 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine-50 border border-pine-200 text-pine-800">
                  <BellIcon size={19} />
                </span>
                <div>
                  <h2 id="wa-modal-title" className="font-display text-lg font-extrabold text-ink leading-snug">
                    Alertas de ofertas por WhatsApp
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Sin spam. Solo descuentos verificados con historial de 90 días.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeAlertModal}
                aria-label="Cerrar ventana"
                className="tactile-chip rounded-full p-1.5 text-ink-subtle hover:bg-paper hover:text-ink"
              >
                <XIcon size={16} />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-ink">
                Elige las categorías que quieres monitorear:
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ALERT_TOPICS.map(({ id, label, Icon }) => {
                  const selected = selectedTopics.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleTopic(id)}
                      aria-pressed={selected}
                      className={`tactile-btn flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold ${
                        selected
                          ? "border-pine-800 bg-pine-50 text-pine-900"
                          : "border-line bg-white text-ink-muted hover:border-line-strong"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <Icon
                          size={14}
                          className={selected ? "text-pine-800" : "text-ink-subtle"}
                        />
                        <span className="truncate">{label}</span>
                      </span>
                      <span
                        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color] duration-150 ${
                          selected
                            ? "border-pine-800 bg-pine-800 text-citron-400"
                            : "border-line-strong bg-white"
                        }`}
                      >
                        {selected && <CheckIcon size={10} strokeWidth={2.8} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeAlertModal}
                className="tactile-btn rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-bold text-ink-muted hover:bg-paper"
              >
                Ahora no
              </button>
              <a
                href="https://whatsapp.com/channel/"
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleJoinChannel}
                className="tactile-btn btn-sheen inline-flex items-center gap-1.5 rounded-xl bg-pine-800 px-5 py-2.5 text-xs font-bold text-white hover:bg-pine-900"
              >
                <MessageCircleIcon size={14} className="text-citron-400" />
                <span>Unirme al canal</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Sonner-inspired Interruptible Toast Viewport (fills hover gap so mouse never drops hover state) */}
      <div
        aria-live="polite"
        aria-atomic="false"
        onMouseEnter={() => {
          setToastHovered(true);
          pauseAllTimers();
        }}
        onMouseLeave={() => {
          setToastHovered(false);
          resumeAllTimers();
        }}
        className="pointer-events-none fixed bottom-16 sm:bottom-5 right-4 z-50 flex flex-col items-end gap-2 max-w-[calc(100vw-2rem)]"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            data-mounted={toast.mounted ? "true" : "false"}
            data-exiting={toast.exiting ? "true" : "false"}
            className="emil-toast pointer-events-auto relative flex items-center gap-2.5 rounded-xl border border-line bg-white/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg shadow-ink/10 min-w-[240px] max-w-sm"
          >
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-pine-800 text-citron-400">
              <CheckIcon size={13} strokeWidth={2.5} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-ink leading-tight">{toast.title}</div>
              {toast.description && (
                <div className="text-[11px] text-ink-muted truncate mt-0.5">{toast.description}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Cerrar notificación"
              className="tactile-chip rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <XIcon size={12} />
            </button>
          </div>
        ))}
      </div>
    </ConsumerMotionContext.Provider>
  );
}

export function useConsumerMotion() {
  const ctx = useContext(ConsumerMotionContext);
  if (!ctx) {
    return {
      pushToast: () => {},
      openAlertModal: () => {},
      closeAlertModal: () => {},
      isTooltipGroupWarm: () => false,
      markTooltipOpened: () => {},
      markTooltipClosed: () => {},
    };
  }
  return ctx;
}
