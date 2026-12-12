import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AmzBugBot Ops — 内部运营审核后台",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900/95 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-slate-950 text-xs font-black">
              OP
            </span>
            <span className="font-bold text-sm sm:text-base tracking-tight">
              AmzBugBot Ops Console <span className="text-slate-400 font-normal text-xs ml-1">MX 内部审核台</span>
            </span>
          </div>
          <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
            Internal Only · NoIndex
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
