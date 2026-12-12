"use client";

import { ReactNode, useEffect, useRef, useState } from "react";

const STAGGER_MS = [0, 45, 85, 120, 150, 175];

export function RevealCard({
  index = 0,
  children,
  className = "",
}: {
  index?: number;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const immediate = index < 6;
  const [revealState, setRevealState] = useState<"idle" | "hidden" | "visible">("idle");

  useEffect(() => {
    if (immediate) return;
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const el = ref.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      setRevealState("visible");
      return;
    }

    setRevealState("hidden");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRevealState("visible");
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -40px 0px", threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [immediate]);

  if (immediate) {
    return (
      <div
        style={{ animationDelay: `${STAGGER_MS[index] ?? 175}ms` }}
        className={`motion-card-enter h-full ${className}`}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      data-reveal={revealState === "idle" ? undefined : revealState}
      className={`reveal-target h-full ${className}`}
    >
      {children}
    </div>
  );
}
