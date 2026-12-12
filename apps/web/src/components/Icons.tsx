import { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & {
  size?: number;
};

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true as const,
  className: `shrink-0 ${className || ""}`.trim(),
});

export function MxFlagIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      width="15"
      height="11"
      viewBox="0 0 15 11"
      aria-hidden="true"
      className={`shrink-0 rounded-[2px] ring-1 ring-white/20 ${className}`}
    >
      <rect width="5" height="11" x="0" y="0" fill="#006847" />
      <rect width="5" height="11" x="5" y="0" fill="#ffffff" />
      <rect width="5" height="11" x="10" y="0" fill="#ce1126" />
      <circle cx="7.5" cy="5.5" r="1.15" fill="#8b5a2b" />
    </svg>
  );
}

export function FlameIcon({ size = 15, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  );
}

export function HeadphonesIcon({ size = 15, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
    </svg>
  );
}

export function HomeSmartIcon({ size = 15, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
      <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}

export function KitchenIcon({ size = 15, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z" />
      <line x1="6" x2="18" y1="17" y2="17" />
    </svg>
  );
}

export function CreditCardIcon({ size = 15, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <line x1="2" x2="22" y1="10" y2="10" />
    </svg>
  );
}

export function ZapIcon({ size = 14, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
    </svg>
  );
}

export function CheckIcon({ size = 15, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M20 6 9 17l-5-5" pathLength={1} />
    </svg>
  );
}

export function ShieldCheckIcon({ size = 15, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function TicketIcon({ size = 15, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
      <path d="M13 5v2" />
      <path d="M13 17v2" />
      <path d="M13 11v2" />
    </svg>
  );
}

export function CopyIcon({ size = 14, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

export function ScaleIcon({ size = 16, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
      <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
      <path d="M7 21h10" />
      <path d="M12 3v18" />
      <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
    </svg>
  );
}

export function SearchIcon({ size = 16, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

export function MessageCircleIcon({ size = 15, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    </svg>
  );
}

export function ShareIcon({ size = 14, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" />
      <line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />
    </svg>
  );
}

export function TrendingDownIcon({ size = 17, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <polyline points="22 17 13.5 8.5 8.5 13.5 2 7" />
      <polyline points="16 17 22 17 22 11" />
    </svg>
  );
}

export function SparklesIcon({ size = 16, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
    </svg>
  );
}

export function TruckIcon({ size = 14, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
      <path d="M15 18H9" />
      <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
      <circle cx="17" cy="18" r="2" />
      <circle cx="7" cy="18" r="2" />
    </svg>
  );
}

export function StarIcon({ size = 13, className, ...props }: IconProps) {
  return (
    <svg
      {...baseProps(size, className)}
      fill="currentColor"
      strokeWidth={1.5}
      {...props}
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

export function TagIcon({ size = 14, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
      <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
    </svg>
  );
}

export function XIcon({ size = 15, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

export function LinkIcon({ size = 14, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

export function BellIcon({ size = 16, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export function RotateCcwIcon({ size = 13, className, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

export function ThumbUpIcon({
  size = 14,
  filled = false,
  className = "",
}: {
  size?: number;
  filled?: boolean;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 1.35 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`.trim()}
    >
      <path d="M6.25 9.25V16.5H3.75C3.06 16.5 2.5 15.94 2.5 15.25V10.5C2.5 9.81 3.06 9.25 3.75 9.25H6.25Z" />
      <path d="M6.25 9.25L9.15 3.55C9.5 2.85 10.45 2.75 10.95 3.35C11.2 3.65 11.3 4.05 11.22 4.44L10.5 7.75H15.35C16.55 7.75 17.45 8.85 17.2 10.02L16.15 15C15.96 15.88 15.18 16.5 14.28 16.5H6.25" />
    </svg>
  );
}

export function ThumbDownIcon({
  size = 14,
  filled = false,
  className = "",
}: {
  size?: number;
  filled?: boolean;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 1.35 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`.trim()}
    >
      <path d="M6.25 10.75V3.5H3.75C3.06 3.5 2.5 4.06 2.5 4.75V9.5C2.5 10.19 3.06 10.75 3.75 10.75H6.25Z" />
      <path d="M6.25 10.75L9.15 16.45C9.5 17.15 10.45 17.25 10.95 16.65C11.2 16.35 11.3 15.95 11.22 15.56L10.5 12.25H15.35C16.55 12.25 17.45 11.15 17.2 9.98L16.15 5C15.96 4.12 15.18 3.5 14.28 3.5H6.25" />
    </svg>
  );
}
