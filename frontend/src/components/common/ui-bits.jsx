export const Logo = ({ light = false }) => (
  <span className="inline-flex items-center gap-2 font-display text-xl font-extrabold tracking-tight">
    <span className={`grid h-8 w-8 place-items-center rounded-md font-mono text-sm ${light ? "bg-white text-[#0D2C54]" : "bg-[#0D2C54] text-white"}`}>SN</span>
    <span className={light ? "text-white" : "text-[#0D2C54]"}>SolveNet</span>
  </span>
);

export const fieldCls =
  "h-14 w-full rounded-lg border-2 border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200";

export const primaryBtn =
  "inline-flex h-14 w-full items-center justify-center gap-2 rounded-lg bg-[#0D2C54] px-6 text-base font-semibold text-white transition-colors hover:bg-[#091F3C] disabled:cursor-not-allowed disabled:opacity-60";

export const outlineBtn =
  "inline-flex h-14 w-full items-center justify-center gap-2 rounded-lg border-2 border-[#0D2C54] bg-white px-6 text-base font-semibold text-[#0D2C54] transition-colors hover:bg-blue-50";
