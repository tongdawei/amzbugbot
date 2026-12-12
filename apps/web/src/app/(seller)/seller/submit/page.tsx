"use client";

import { useState } from "react";
import { apiFetch, formatMXN } from "@/lib/api";

interface SubmitRes {
  coupon_id: string;
  lookup_token: string;
  status: string;
  short_code: string;
  message: string;
}

interface StatusRes {
  lookup_token: string;
  status: string;
  ai_title_es: string;
  promo_code?: string | null;
  final_price_mxn?: string | null;
  real_discount_pct: string;
  price_verdict: string;
  valid_clicks: number;
  copy_code_count: number;
  reported_invalid_count: number;
  is_sponsored: boolean;
  review_notes?: string | null;
  public_url?: string | null;
}

export default function SellerSubmitPage() {
  const [form, setForm] = useState({
    company_or_store_name: "",
    wechat_id: "",
    email: "",
    product_url: "",
    promo_code: "",
    promo_url: "",
    discount_type: "percent",
    discount_value: "50",
    stackable_clip_coupon_pct: "0",
    inventory_qty: "100",
    category_slug: "tecnologia",
    seller_note_zh: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitRes | null>(null);
  const [submitError, setSubmitError] = useState("");

  const [lookupToken, setLookupToken] = useState("");
  const [lookupResult, setLookupResult] = useState<StatusRes | null>(null);
  const [lookupError, setLookupError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError("");
    setSubmitResult(null);
    try {
      const payload = {
        company_or_store_name: form.company_or_store_name,
        wechat_id: form.wechat_id,
        email: form.email || null,
        product_url: form.product_url,
        promo_code: form.promo_code,
        promo_url: form.promo_url || null,
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value),
        stackable_clip_coupon_pct: Number(form.stackable_clip_coupon_pct || 0),
        inventory_qty: form.inventory_qty ? Number(form.inventory_qty) : null,
        category_slug: form.category_slug,
        seller_note_zh: form.seller_note_zh || null,
      };
      const res = await apiFetch<SubmitRes>("/api/v1/seller/submissions", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setSubmitResult(res);
      setLookupToken(res.lookup_token);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "提交失败，请检查链接和参数。");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!lookupToken.trim()) return;
    setLookupError("");
    setLookupResult(null);
    try {
      const res = await apiFetch<StatusRes>(
        `/api/v1/seller/submissions/${encodeURIComponent(lookupToken.trim())}`
      );
      setLookupResult(res);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "未查询到该回执码");
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div>
          <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            墨西哥站 B 端清库存通道 · 冷启动期免费放量
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
            提交 Amazon MX / 美客多清仓折扣码
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            无需注册账号。建议折扣 ≥ 35%、评分 ≥ 4.0、非先涨后降。系统将自动通过 Keepa 核验历史价、AI
            生成地道墨西哥西语文案，并排期推送至站内搜索置顶位及 WhatsApp / Facebook 折扣社群。
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">店铺 / 公司名 *</label>
            <input
              required
              value={form.company_or_store_name}
              onChange={(e) => setForm({ ...form, company_or_store_name: e.target.value })}
              placeholder="例：深圳声科墨西哥站"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">联系微信 *</label>
            <input
              required
              value={form.wechat_id}
              onChange={(e) => setForm({ ...form, wechat_id: e.target.value })}
              placeholder="微信号（审核与付费置顶对接）"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              商品链接（Amazon MX 或美客多 MLM）*
            </label>
            <input
              type="url"
              required
              value={form.product_url}
              onChange={(e) => setForm({ ...form, product_url: e.target.value })}
              placeholder="https://www.amazon.com.mx/dp/B0... 或 https://articulo.mercadolibre.com.mx/MLM-..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">促销码 (Promo Code) *</label>
            <input
              required
              value={form.promo_code}
              onChange={(e) => setForm({ ...form, promo_code: e.target.value })}
              placeholder="例：50OFFMX"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              社媒促销直达链接（选填）
            </label>
            <input
              type="url"
              value={form.promo_url}
              onChange={(e) => setForm({ ...form, promo_url: e.target.value })}
              placeholder="https://www.amazon.com.mx/promocode/..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">折扣类型与力度 *</label>
            <div className="flex gap-2">
              <select
                value={form.discount_type}
                onChange={(e) => setForm({ ...form, discount_type: e.target.value })}
                className="rounded-xl border border-slate-300 px-2 py-2 text-sm bg-white"
              >
                <option value="percent">百分比 (% OFF)</option>
                <option value="fixed_mxn">立减 (MXN)</option>
              </select>
              <input
                type="number"
                required
                min={1}
                value={form.discount_value}
                onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              叠加页面勾选券 (% / 选填)
            </label>
            <input
              type="number"
              min={0}
              max={80}
              value={form.stackable_clip_coupon_pct}
              onChange={(e) => setForm({ ...form, stackable_clip_coupon_pct: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">品类归属</label>
            <select
              value={form.category_slug}
              onChange={(e) => setForm({ ...form, category_slug: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="tecnologia">3C 数码配件</option>
              <option value="hogar-inteligente">智能家居 / 小家电</option>
              <option value="electrodomesticos">厨房家电</option>
              <option value="otros">其他全品类</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">预计清仓库存数量</label>
            <input
              type="number"
              min={1}
              value={form.inventory_qty}
              onChange={(e) => setForm({ ...form, inventory_qty: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              中文卖点补充（AI 会自动翻译成地道墨西哥西语）
            </label>
            <textarea
              rows={2}
              value={form.seller_note_zh}
              onChange={(e) => setForm({ ...form, seller_note_zh: e.target.value })}
              placeholder="例：墨西哥城 FBA 本地仓发货、支持 6 期免息、自带中英西三语说明书"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? "正在提交并启动自动核验..." : "提交清仓折扣码"}
            </button>
          </div>
        </form>

        {submitError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
            {submitError}
          </div>
        )}

        {submitResult && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-1 text-sm text-emerald-900">
            <div className="font-bold">✅ {submitResult.message}</div>
            <div>
              你的专属查询回执码：<code className="font-mono font-black">{submitResult.lookup_token}</code>
            </div>
          </div>
        )}
      </section>

      {/* Lookup by token */}
      <section id="lookup" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-slate-900">📊 凭回执码查审核进度与出站点击</h2>
        <form onSubmit={handleLookup} className="flex gap-2">
          <input
            value={lookupToken}
            onChange={(e) => setLookupToken(e.target.value)}
            placeholder="输入回执码，如 MX-DEMO0001"
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm uppercase"
          />
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
          >
            查询
          </button>
        </form>

        {lookupError && <div className="text-xs text-rose-600">{lookupError}</div>}

        {lookupResult && (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900">{lookupResult.ai_title_es}</span>
              <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">
                {lookupResult.status}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
              <div>折后价：{formatMXN(lookupResult.final_price_mxn)}</div>
              <div>真实折扣：{lookupResult.real_discount_pct}%</div>
              <div>有效点击：{lookupResult.valid_clicks}</div>
              <div>复制码次数：{lookupResult.copy_code_count}</div>
            </div>
            {lookupResult.review_notes && (
              <div className="text-xs text-amber-800 bg-amber-50 p-2 rounded-lg">
                {lookupResult.review_notes}
              </div>
            )}
            {lookupResult.public_url && (
              <div className="text-xs">
                已上线落地页：
                <a href={lookupResult.public_url} className="text-emerald-700 underline ml-1">
                  {lookupResult.public_url}
                </a>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
