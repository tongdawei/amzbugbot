"use client";

import { useState } from "react";
import { AdminCouponItem, apiFetch, formatMXN, SearchGapItem } from "@/lib/api";

export default function AdminDashboardPage() {
  const [adminKey, setAdminKey] = useState("change-me-admin-secret");
  const [statusFilter, setStatusFilter] = useState("pending_review");
  const [items, setItems] = useState<AdminCouponItem[]>([]);
  const [gaps, setGaps] = useState<SearchGapItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState("");

  async function loadAll(nextStatus = statusFilter) {
    setLoading(true);
    setError("");
    try {
      const headers = { "X-Admin-Key": adminKey };
      const qs = nextStatus ? `?status=${nextStatus}` : "";
      const [subRes, gapRes] = await Promise.all([
        apiFetch<{ items: AdminCouponItem[] }>(`/api/v1/admin/submissions${qs}`, { headers }),
        apiFetch<{ items: SearchGapItem[] }>("/api/v1/admin/insights/search-gaps", { headers }),
      ]);
      setItems(subRes.items);
      setGaps(gapRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败，请核对 X-Admin-Key");
    } finally {
      setLoading(false);
    }
  }

  async function updateCoupon(
    id: string,
    patch: { status?: string; is_sponsored?: boolean; boost_weight?: number }
  ) {
    try {
      await apiFetch(`/api/v1/admin/coupons/${id}`, {
        method: "PATCH",
        headers: { "X-Admin-Key": adminKey },
        body: JSON.stringify(patch),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新失败");
    }
  }

  async function copyText(tag: string, text?: string | null) {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedId(tag);
    setTimeout(() => setCopiedId(""), 1800);
  }

  return (
    <div className="space-y-8 text-slate-900">
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-sm space-y-4 text-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-white">
              审核队列 & 社群推文复制助手
            </h1>
            <p className="text-xs text-slate-400">
              10 秒核验历史价防伪 → 一键上线 → 一键复制 WhatsApp / Facebook 防限流推文
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="X-Admin-Key"
              className="rounded-xl border border-slate-700 bg-slate-950 text-slate-100 px-3 py-2 text-xs"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                void loadAll(e.target.value);
              }}
              className="rounded-xl border border-slate-700 bg-slate-950 text-slate-100 px-3 py-2 text-xs"
            >
              <option value="pending_review">待审核 (pending_review)</option>
              <option value="active">已上线 (active)</option>
              <option value="pending_verify">核验中 (pending_verify)</option>
              <option value="rejected">已驳回 (rejected)</option>
              <option value="">全部状态</option>
            </select>
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              {loading ? "加载中..." : "拉取数据"}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}
      </section>

      {/* Review Cards */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-100">优惠券队列 ({items.length})</h2>
        {items.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
            点击上方“拉取数据”加载审核队列。
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-sm space-y-3 text-slate-100"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-400">
                    回执码: <strong className="text-slate-200">{item.lookup_token || "-"}</strong> · 卖家:{" "}
                    <strong className="text-slate-200">{item.seller_name || "官方/系统"}</strong> (微信:{" "}
                    {item.seller_wechat || "-"})
                  </div>
                  <h3 className="text-base font-bold text-white mt-1">{item.ai_title_es}</h3>
                  <div className="text-xs text-slate-300 mt-1 flex flex-wrap gap-3">
                    <span>码: {item.promo_code || "无"}</span>
                    <span>
                      折后: {item.final_price_mxn ? formatMXN(item.final_price_mxn) : "全站/银行满减"}
                    </span>
                    <span>真实折扣: {item.real_discount_pct}%</span>
                    <span>防伪结论: {item.price_verdict}</span>
                    <span>点击/复制: {item.valid_clicks}/{item.copy_code_count}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void updateCoupon(item.id, { status: "active" })}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    ✅ 通过上线
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void updateCoupon(item.id, {
                        status: "active",
                        is_sponsored: true,
                        boost_weight: 30,
                      })
                    }
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    ⭐ 置顶赞助
                  </button>
                  <button
                    type="button"
                    onClick={() => void updateCoupon(item.id, { status: "rejected" })}
                    className="rounded-lg bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-200"
                  >
                    ❌ 驳回
                  </button>
                </div>
              </div>

              {item.review_notes && (
                <div className="rounded-xl bg-amber-950/60 border border-amber-500/40 p-2.5 text-xs text-amber-200">
                  {item.review_notes}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                    <span>📲 WhatsApp 频道推文</span>
                    <button
                      type="button"
                      onClick={() => void copyText(`wa-${item.id}`, item.social_post_wa)}
                      className="text-amber-400 hover:underline"
                    >
                      {copiedId === `wa-${item.id}` ? "已复制!" : "一键复制"}
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap text-[11px] text-slate-300 font-sans">
                    {item.social_post_wa || "暂无生成文案"}
                  </pre>
                </div>
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                    <span>📣 Facebook 防限流推文（首评放链）</span>
                    <button
                      type="button"
                      onClick={() => void copyText(`fb-${item.id}`, item.social_post_fb)}
                      className="text-amber-400 hover:underline"
                    >
                      {copiedId === `fb-${item.id}` ? "已复制!" : "一键复制"}
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap text-[11px] text-slate-300 font-sans">
                    {item.social_post_fb || "暂无生成文案"}
                  </pre>
                </div>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Search Gaps */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3 text-slate-100">
        <h2 className="text-base font-bold text-white">
          🎯 C 端高频无清仓码搜索词（B 端招商弹药库）
        </h2>
        {gaps.length === 0 ? (
          <p className="text-xs text-slate-400">暂无搜索缺口记录。</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2">归一化关键词</th>
                  <th className="py-2">总搜索次数</th>
                  <th className="py-2">无 B 端清仓码次数</th>
                  <th className="py-2">最近搜索</th>
                </tr>
              </thead>
              <tbody>
                {gaps.map((g) => (
                  <tr key={g.normalized_query} className="border-b border-slate-800/60">
                    <td className="py-2 font-semibold text-white">{g.normalized_query}</td>
                    <td className="py-2 text-slate-300">{g.search_count}</td>
                    <td className="py-2 font-bold text-rose-400">{g.zero_clearance_count}</td>
                    <td className="py-2 text-slate-400">
                      {new Date(g.last_searched_at).toLocaleString("es-MX")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
