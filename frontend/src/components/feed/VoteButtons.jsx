import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, HelpCircle, Loader2, UserRound, XCircle } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { VOTE_ANSWERS } from "@/lib/civic";
import { useT } from "@/lib/i18n";

const YES = "border-2 border-[#07833F] bg-[#07833F] text-white hover:bg-[#066932]";
const NO = "border-2 border-red-500 bg-white text-red-700 hover:bg-red-50";
const SKIP = { value: "cannot_verify", label: "vote.cannot", icon: HelpCircle, cls: "border-2 border-blue-500 bg-white text-blue-700 hover:bg-blue-50" };
const OPTIONS = {
  report: [{ value: "confirm", label: "vote.confirm", icon: CheckCircle2, cls: YES }, { value: "fake", label: "vote.fake", icon: XCircle, cls: NO }, SKIP],
  closure: [{ value: "fixed", label: "vote.fixed", icon: CheckCircle2, cls: YES }, { value: "not_fixed", label: "vote.notFixed", icon: XCircle, cls: NO }, SKIP],
  reporter: [{ value: "fixed", label: "vote.fixed", icon: CheckCircle2, cls: YES }, { value: "not_fixed", label: "vote.notFixed", icon: XCircle, cls: NO }, SKIP],
};

export function VoteAnswer({ value, testid }) {
  const { t } = useT();
  return (
    <p data-testid={testid} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-base font-semibold text-emerald-900">
      <CheckCircle2 className="h-4 w-4" /> {t(`vote.a.${value}`, null, VOTE_ANSWERS[value] || t("vote.a.generic"))}
    </p>
  );
}

const CHOICE = { confirm: "vote.confirm", fake: "vote.fake", cannot_verify: "vote.cannot", fixed: "vote.fixed", not_fixed: "vote.notFixed" };

function Box({ testid, children, tone = "green" }) {
  const cls = tone === "green" ? "border-[#07833F] bg-[#E7F7EA] text-[#066932]" : "border-slate-300 bg-slate-50 text-[#0F172A]";
  return <div data-testid={testid} onClick={(e) => e.stopPropagation()} className={`flex items-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-bold ${cls}`}>{children}</div>;
}

export function VoteBox({ testid, choice, mine = false, fixed = false }) {
  const { t } = useT();
  if (mine) return <Box testid={testid} tone="grey"><UserRound className="h-5 w-5 shrink-0" /> {t(fixed ? "vote.mineFixed" : "vote.mineBox")}</Box>;
  return <Box testid={testid}><CheckCircle2 className="h-5 w-5 shrink-0" /> {t("vote.yourAnswer", { choice: t(CHOICE[choice] || "vote.a.generic") })}</Box>;
}

export function VoteButtons({ ticketId, channel, myVote, mine, onVoted, testid, phase = "report", reporter = false, panel = false }) {
  const { t } = useT();
  const [busy, setBusy] = useState(null);
  if (panel && mine) return <VoteBox testid={`${testid}-mine`} mine />;
  if (panel && myVote) return <VoteBox testid={`${testid}-answer`} choice={myVote} />;
  if (mine) {
    return (
      <p data-testid={`${testid}-mine`} className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-900">
        <UserRound className="h-4 w-4" /> {t("vote.mine")}
      </p>
    );
  }
  if (myVote) return <VoteAnswer value={myVote} testid={`${testid}-answer`} />;
  const cast = async (value) => {
    setBusy(value);
    try {
      const r = (await api.post(`/tickets/${ticketId}/vote`, { phase, value, channel })).data;
      if (r.alreadyVoted) toast.info(t("vote.already"));
      else toast.success(t("vote.thanks"));
      onVoted?.(r.vote.value);
    } catch (e) {
      toast.error(errMsg(e, t("vote.fail")));
    } finally {
      setBusy(null);
    }
  };
  return (
    <div data-testid={testid} onClick={(e) => e.stopPropagation()}>
      {panel && <p data-testid={`${testid}-question`} className="mb-2 text-base font-bold text-[#0F172A]">{t(phase === "closure" ? "vote.q.closure" : "vote.q.report")}</p>}
      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
      {OPTIONS[phase === "closure" && reporter ? "reporter" : phase].map((o) => (
        <button key={o.value} type="button" data-testid={`${testid}-${o.value}`} disabled={!!busy}
          onClick={(e) => { e.stopPropagation(); cast(o.value); }}
          className={`inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-3 text-base font-semibold transition-colors disabled:opacity-60 ${o.cls}`}>
          {busy === o.value ? <Loader2 className="h-4 w-4 animate-spin" /> : <o.icon className="h-5 w-5" />} {t(o.label)}
        </button>
      ))}
      </div>
    </div>
  );
}
