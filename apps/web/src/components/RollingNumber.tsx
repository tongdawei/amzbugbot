"use client";

import { useEffect, useRef, useState } from "react";

export function RollingNumber({
  value,
  suffix = "",
  className = "",
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const prevRef = useRef<number>(value);
  const [anim, setAnim] = useState<{ from: number; to: number; dir: 1 | -1; key: number } | null>(
    null
  );

  useEffect(() => {
    if (value !== prevRef.current) {
      const from = prevRef.current;
      const dir: 1 | -1 = value > from ? 1 : -1;
      prevRef.current = value;
      setAnim((curr) => ({ from, to: value, dir, key: (curr?.key ?? 0) + 1 }));
      const timer = setTimeout(() => setAnim(null), 320);
      return () => clearTimeout(timer);
    }
  }, [value]);

  if (!anim) {
    return (
      <span className={`inline-flex items-center tabular-nums leading-none ${className}`}>
        {value}
        {suffix}
      </span>
    );
  }

  return (
    <span
      className={`relative inline-grid overflow-hidden tabular-nums leading-none ${className}`}
    >
      {/* Invisible sizer keeps exact target width */}
      <span className="invisible col-start-1 row-start-1">
        {anim.to}
        {suffix}
      </span>
      <span
        key={`out-${anim.key}`}
        aria-hidden="true"
        className={`col-start-1 row-start-1 ${
          anim.dir === 1 ? "roll-out-up" : "roll-out-down"
        }`}
      >
        {anim.from}
        {suffix}
      </span>
      <span
        key={`in-${anim.key}`}
        className={`col-start-1 row-start-1 ${
          anim.dir === 1 ? "roll-in-up" : "roll-in-down"
        }`}
      >
        {anim.to}
        {suffix}
      </span>
    </span>
  );
}
