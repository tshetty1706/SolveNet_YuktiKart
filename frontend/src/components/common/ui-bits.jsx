export const Logo = ({ light = false }) => (
  <span className="inline-flex items-center gap-2 font-display text-xl font-extrabold tracking-tight">
    <span className={`grid h-8 w-8 place-items-center rounded-md font-mono text-sm ${light ? "bg-white text-[#1D4ED8]" : "bg-[#1D4ED8] text-white"}`}>SN</span>
    <span className={light ? "text-white" : "text-[#1D4ED8]"}>SolveNet</span>
  </span>
);

export const fieldCls =
  "h-14 w-full rounded-lg border-2 border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-500 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200";

export const primaryBtn =
  "inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 text-base font-semibold text-white transition-colors hover:bg-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-60";

export const outlineBtn =
  "inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1D4ED8] bg-white px-6 text-base font-semibold text-[#1D4ED8] transition-colors hover:bg-blue-50";

export const cardCls = "rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06),0_4px_12px_rgba(15,23,42,0.04)]";
export const smallBtnCls = "inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50";
