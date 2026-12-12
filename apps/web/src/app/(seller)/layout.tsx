import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "AmzBugBot 卖家工作台 — 墨西哥站清库存与折扣码投放",
  description: "面向 Amazon MX 与美客多墨西哥站中国卖家的站外折扣码提报与投放数据查询门户。",
};

export default function SellerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <Link href="/seller/submit" className="flex items-center gap-2.5 font-bold text-slate-900">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white text-xs font-black">
              B
            </span>
            <span className="text-base">
              AmzBugBot <span className="text-blue-600 font-semibold text-sm">墨西哥站卖家工作台</span>
            </span>
          </Link>

          <nav className="flex items-center gap-4 text-xs sm:text-sm font-medium text-slate-600">
            <Link href="/seller/submit" className="text-blue-700 font-semibold">
              提交清仓码
            </Link>
            <a href="#lookup" className="hover:text-blue-700">
              回执查数据
            </a>
            <span className="hidden sm:inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              冷启动期免坑位费
            </span>
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6">{children}</main>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        AmzBugBot 跨境卖家站外清仓合作平台 · 独立卖家端（与墨西哥 C 端站点完全隔离）
      </footer>
    </div>
  );
}
