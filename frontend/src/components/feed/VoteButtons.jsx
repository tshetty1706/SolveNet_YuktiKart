import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, HelpCircle, Loader2, UserRound, XCircle } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { VOTE_ANSWERS } from "@/lib/civic";

const YES = "bg-[#1D4ED8] text-white hover:bg-[#1E3A8A]";
const NO = "border-2 border-rose-300 bg-white text-rose-800 hover:bg-rose-50";
const SKIP = { value: "cannot_verify", label: "Cannot verify", icon: HelpCircle, cls: "border-2 border-slate-300 bg-white text-slate-700 hover:bg-slate-50" };
const OPTIONS = {
  report: [{ value: "confirm", label: "Confirm issue exists", icon: CheckCircle2, cls: YES }, { value: "fake", label: "Not present - fake", icon: XCircle, cls: NO }, SKIP],
  closure: [{ value: "fixed", label: "Confirm fix", icon: CheckCircle2, cls: YES }, { value: "not_fixed", label: "Issue still persists", icon: XCircle, cls: NO }, SKIP],
  reporter: [{ value: "fixed", label: "Yes, fixed", icon: CheckCircle2, cls: YES }, { value: "not_fixed", label: "No, still not fixed", icon: XCircle, cls: NO }, SKIP],
};

export function VoteAnswer({ value, testid }) {
  return (
    <p data-testid={testid} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-900">
      <CheckCircle2 className="h-4 w-4" /> {VOTE_ANSWERS[value] || "You answered"}
    </p>
  );
}

export function VoteButtons({ ticketId, channel, myVote, mine, onVoted, testid, phase = "report", reporter = false }) {
  const [busy, setBusy] = useState(null);
  if (mine) {
    return (
      <p data-testid={`${testid}-mine`} className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-900">
        <UserRound className="h-4 w-4" /> Your report
      </p>
    );
  }
  if (myVote) return <VoteAnswer value={myVote} testid={`${testid}-answer`} />;
  const cast = async (value) => {
    setBusy(value);
    try {
      const r = (await api.post(`/tickets/${ticketId}/vote`, { phase, value, channel })).data;
      if (r.alreadyVoted) toast.info("You already voted on this issue. Your first answer is kept.");
      else toast.success("Thank you. Your answer was recorded.");
      onVoted?.(r.vote.value);
    } catch (e) {
      toast.error(errMsg(e, "We could not record your answer. Please try again."));
    } finally {
      setBusy(null);
    }
  };
  return (
    <div data-testid={testid} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {OPTIONS[phase === "closure" && reporter ? "reporter" : phase].map((o) => (
        <button key={o.value} type="button" data-testid={`${testid}-${o.value}`} disabled={!!busy}
          onClick={(e) => { e.stopPropagation(); cast(o.value); }}
          className={`inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-colors disabled:opacity-60 ${o.cls}`}>
          {busy === o.value ? <Loader2 className="h-4 w-4 animate-spin" /> : <o.icon className="h-4 w-4" />} {o.label}
        </button>
      ))}
    </div>
  );
}
