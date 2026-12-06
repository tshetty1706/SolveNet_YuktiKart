import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { BadgeCheck, ImageOff, MapPin, Users } from "lucide-react";
import { mediaSrc } from "@/lib/api";
import { FRIENDLY_STATUS, TIMELINE, statusClass, timelineIndex } from "@/lib/civic";
import { useT } from "@/lib/i18n";
import { PriorityBadge } from "@/components/common/Badges";
import { cardCls } from "@/components/common/ui-bits";
import { VoteButtons } from "@/components/feed/VoteButtons";

const Photo = ({ p, alt, className = "" }) => (
  p?.url ? <img src={mediaSrc(p.url)} alt={alt} loading="lazy" className={`h-full w-full object-cover ${className}`} />
    : <div className="grid h-full w-full place-items-center bg-slate-200 text-xs text-slate-500"><span className="flex flex-col items-center gap-1"><ImageOff className="h-5 w-5" />{p?.label || "No photo"}</span></div>
);

function Photos({ item }) {
  const { t } = useT();
  const [i, setI] = useState(0);
  if (item.fixed || item.phase === "closure") {
    return (
      <div data-testid={`feed-before-after-${item.id}`} className="relative grid aspect-[4/3] grid-cols-2 gap-0.5 bg-slate-100">
        <div className="relative"><Photo p={item.photos[0]} alt={t("feed.before")} /><span className="absolute left-2 top-2 rounded bg-black/70 px-2 py-0.5 text-xs font-semibold text-white">{t("feed.before")}</span></div>
        <div className="relative"><Photo p={item.closurePhoto || { label: t("feed.afterSoon") }} alt={t("feed.after")} /><span className="absolute left-2 top-2 rounded bg-black/70 px-2 py-0.5 text-xs font-semibold text-white">{t("feed.after")}</span></div>
        {item.fixed ? <span className="absolute bottom-2 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold text-white"><BadgeCheck className="h-3.5 w-3.5" /> {t("feed.fixed")}</span>
          : <span data-testid={`feed-fix-submitted-${item.id}`} className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-purple-700 px-3 py-1 text-xs font-bold text-white">{t("feed.fixSubmitted")}</span>}
      </div>
    );
  }
  return (
    <div className="relative">
      <div onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]" data-testid={`feed-photos-${item.id}`}>
        {item.photos.map((p, k) => <div key={k} className="aspect-[4/3] w-full shrink-0 snap-center bg-slate-100"><Photo p={p} alt={`Photo ${k + 1} of the issue`} /></div>)}
      </div>
      {item.photos.length > 1 && (
        <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5" data-testid={`feed-photo-dots-${item.id}`}>
          {item.photos.map((_, k) => <span key={k} className={`h-1.5 w-1.5 rounded-full ${k === i ? "bg-white" : "bg-white/50"}`} />)}
        </div>
      )}
    </div>
  );
}

function Progress({ status }) {
  const { t } = useT();
  const at = timelineIndex(status);
  return (
    <div data-testid="feed-progress" className="mt-3">
      <div className="flex gap-1">{TIMELINE.map((s, k) => <span key={s} className={`h-1.5 flex-1 rounded-full ${k <= at ? "bg-[#1D4ED8]" : "bg-slate-200"}`} />)}</div>
      <div className="mt-1 flex justify-between text-xs font-semibold text-slate-600">{TIMELINE.map((s, k) => <span key={s} className={k <= at ? "text-slate-900" : ""}>{t(`tl.${s}`, null, s)}</span>)}</div>
    </div>
  );
}

export function FeedCard({ item, onOpen, onVoted }) {
  const { t } = useT();
  const open = () => onOpen(item.id);
  const statusText = t(`st.${item.status}`, null, FRIENDLY_STATUS[item.status] || item.status);
  return (
    <article data-testid={`feed-card-${item.id}`} className={`${cardCls} sn-rise overflow-hidden`}>
      <div role="button" tabIndex={0} onClick={open} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && open()} className="cursor-pointer" data-testid={`feed-open-${item.id}`}>
        <p className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-200 text-slate-600"><Users className="h-3.5 w-3.5" /></span>
          {t("feed.neighbour")} · {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
        </p>
        <Photos item={item} />
        <div className="px-4 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span data-testid={`feed-category-${item.id}`} className="rounded-full bg-slate-900 px-2.5 py-1 text-sm font-semibold text-white">{t(`cat.${item.category}`, null, item.category)}</span>
            <PriorityBadge level={item.priority.level} total={item.priority.total} forced={item.priority.safetyForced} />
          </div>
          <p data-testid={`feed-place-${item.id}`} className="mt-2 text-lg font-bold text-slate-900">{item.placeName}</p>
          <p data-testid={`feed-distance-${item.id}`} className="flex items-center gap-1 text-base text-slate-700"><MapPin className="h-4 w-4" /> {t("feed.distance", { m: item.distanceM })}</p>
          <span data-testid={`feed-status-${item.id}`} className={`mt-2 inline-flex rounded-full border px-3 py-1 text-sm font-medium ${statusClass(item.status)}`}>{statusText}</span>
          <p data-testid={`feed-reason-${item.id}`} className="mt-2 truncate text-base text-slate-700">{item.aiReason}</p>
          <p data-testid={`feed-others-${item.id}`} className="mt-1 text-sm font-semibold text-blue-900">
            {item.othersCount > 1 ? t("feed.othersMany", { n: item.othersCount }) : item.othersCount === 1 ? t("feed.othersOne") : t("feed.onlyOne")}
          </p>
          <Progress status={item.status} />
        </div>
      </div>
      <div className="px-4 pb-4 pt-3">
        <VoteButtons ticketId={item.id} channel="feed" phase={item.phase} myVote={item.myVote} mine={item.mine} testid={`feed-vote-${item.id}`} onVoted={(v) => onVoted(item.id, v)} />
      </div>
    </article>
  );
}

export const FeedCardSkeleton = () => (
  <div data-testid="feed-skeleton" className={`${cardCls} overflow-hidden`}>
    <div className="h-10 animate-pulse bg-slate-100" />
    <div className="aspect-[4/3] animate-pulse bg-slate-200" />
    <div className="space-y-2 p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-slate-200" /><div className="h-5 w-2/3 animate-pulse rounded bg-slate-200" /><div className="h-12 animate-pulse rounded-xl bg-slate-100" /></div>
  </div>
);
