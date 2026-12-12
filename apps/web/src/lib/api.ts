export type Platform = "amazon_mx" | "mercadolibre_mx";
export type PriceVerdict = "historical_low" | "good_deal" | "normal" | "inflated_warning";
export type CouponStatus = "pending_verify" | "pending_review" | "active" | "expired" | "rejected";

export interface ProductSummary {
  id: string;
  platform: Platform;
  external_id: string;
  title_es: string;
  brand?: string | null;
  category_slug: string;
  image_url?: string | null;
  raw_url: string;
  current_price_mxn: string;
  list_price_mxn?: string | null;
  avg_30d_price_mxn?: string | null;
  lowest_90d_price_mxn?: string | null;
  rating?: string | null;
  review_count: number;
  is_local_warehouse: boolean;
  msi_months: number;
  price_updated_at: string;
  affiliate_url?: string | null;
}

export interface CouponCardData {
  id: string;
  slug: string;
  short_code: string;
  source_type: "seller_clearance" | "platform_public" | "bank_promo";
  platform: Platform;
  promo_code?: string | null;
  stackable_clip_coupon_pct: number;
  min_spend_mxn?: string | null;
  bank_name?: string | null;
  discount_type: "percent" | "fixed_mxn";
  discount_value: string;
  final_price_mxn?: string | null;
  real_discount_pct: string;
  price_verdict: PriceVerdict;
  ai_title_es: string;
  ai_bullets_es: string[];
  is_sponsored: boolean;
  valid_clicks: number;
  copy_code_count: number;
  reported_valid_count: number;
  reported_invalid_count: number;
  expires_at?: string | null;
  go_url: string;
  product?: ProductSummary | null;
}

export interface DealsListResponse {
  items: CouponCardData[];
  total: number;
  page: number;
  page_size: number;
}

export interface PricePoint {
  price_mxn: string;
  recorded_at: string;
  source: string;
}

export interface DealDetailResponse {
  coupon: CouponCardData;
  price_history: PricePoint[];
  alternatives: CouponCardData[];
}

export interface SearchResponse {
  query: string;
  normalized_query: string;
  clearance_coupons: CouponCardData[];
  platform_products: ProductSummary[];
  public_promos: CouponCardData[];
  cached: boolean;
}

export interface CheckUrlResponse {
  platform: Platform;
  external_id: string;
  product: ProductSummary;
  price_verdict: PriceVerdict;
  verdict_message_es: string;
  price_history: PricePoint[];
  cross_platform_matches: ProductSummary[];
  clearance_alternatives: CouponCardData[];
  public_promos: CouponCardData[];
}

export interface AdminCouponItem extends CouponCardData {
  status: CouponStatus;
  lookup_token?: string | null;
  boost_weight: number;
  seller_name?: string | null;
  seller_wechat?: string | null;
  seller_note_zh?: string | null;
  review_notes?: string | null;
  social_post_wa?: string | null;
  social_post_fb?: string | null;
  created_at: string;
}

export interface SearchGapItem {
  normalized_query: string;
  search_count: number;
  zero_clearance_count: number;
  last_searched_at: string;
}

export function getApiBase(): string {
  if (typeof window === "undefined") {
    return (
      process.env.INTERNAL_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      "http://127.0.0.1:8000"
    );
  }
  return process.env.NEXT_PUBLIC_API_URL || "";
}

export function formatMXN(value?: string | number | null): string {
  if (value === null || value === undefined || value === "") return "$0 MXN";
  const num = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(num)) return `$${value} MXN`;
  return `$${num.toLocaleString("es-MX", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} MXN`;
}

export function platformLabel(platform: Platform): string {
  return platform === "amazon_mx" ? "Amazon MX" : "Mercado Libre";
}

export function verdictBadge(verdict: PriceVerdict): { label: string; className: string } {
  switch (verdict) {
    case "historical_low":
      return {
        label: "Mínimo histórico",
        className: "bg-emerald-100 text-emerald-800 border-emerald-200",
      };
    case "good_deal":
      return {
        label: "Buena oferta",
        className: "bg-teal-100 text-teal-800 border-teal-200",
      };
    case "inflated_warning":
      return {
        label: "Precio inflado",
        className: "bg-rose-100 text-rose-800 border-rose-200",
      };
    default:
      return {
        label: "Precio habitual",
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiBase()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}
