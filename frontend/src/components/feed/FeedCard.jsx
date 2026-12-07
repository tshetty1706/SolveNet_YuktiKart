import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { BadgeCheck, Droplet, Droplets, ImageOff, MapPin, Construction, Trash2, AlertCircle, UserCheck } from "lucide-react";
import { mediaSrc } from "@/lib/api";
import { FRIENDLY_STATUS, PRIORITY, statusClass } from "@/lib/civic";
import { safetyReasonKey } from "@/lib/priorityText";
import { useT } from "@/lib/i18n";
import { VoteButtons, VoteBox } from "@/components/feed/VoteButtons";
import { PhotoLightbox } from "@/components/feed/PhotoLightbox";

const CAT_ICON = { ROAD_DAMAGE: Construction, SOLID_WASTE: Trash2, DRAINAGE: Droplets, WATER_LEAKAGE: Droplet, OTHER: AlertCircle };
const card = "sn-rise overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.07)]";

function Frame({ p, alt, label, badge, onZoom, testid }) {
  const { t } = useT();
  return (
    <div className="relative aspect-[4/3] min-h-[200px] w-full shrink-0 snap-center overflow-hidden bg-slate-100" data-testid={testid}>
      {p?.url ? (
        <button type="button" aria-label={t("feed.zoom")} onClick={(e) => { e.stopPropagation(); onZoom(p.url, alt); }} className="block h-full w-full">
          <img src={mediaSrc(p.url)} alt={alt} loading="lazy" className="h-full w-full object-cover object-center" />
        </button>
      ) : (
        <div className="grid h-full w-full place-items-center bg-slate-100 text-sm text-slate-500"><span className="flex flex-col items-center gap-1 px-3 text-center"><ImageOff className="h-6 w-6" />{p?.label || t("feed.noPhoto")}</span></div>
      )}
      {label && <span className="absolute left-2 top-2 rounded-md bg-black/70 px-2 py-0.5 text-xs font-semibold text-white">{label}</span>}
      {badge}
    </div>
  );
}

function BeforeAfter({ item, onZoom }) {
  const { t } = useT();
  const after = item.closurePhoto?.url ? item.closurePhoto : { label: t("feed.afterNA") };
  const badge = item.fixed
    ? <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-[#07833F] px-3 py-1 text-xs font-bold text-white"><BadgeCheck className="h-3.5 w-3.5" /> {t("feed.fixedBadge")}</span>
    : <span data-testid={`feed-fix-submitted-${item.id}`} className="absolute bottom-2 right-2 rounded-full bg-purple-700 px-3 py-1 text-xs font-bold text-white">{t("feed.pleaseVerify")}</span>;
  return (
    <div data-testid={`feed-before-after-${item.id}`} className="grid grid-cols-1 gap-1 md:grid-cols-2">
      <Frame p={item.photos[0]} alt={t("feed.before")} label={t("feed.before")} onZoom={onZoom} />
      <Frame p={after} alt={t("feed.after")} label={t("feed.after")} badge={badge} onZoom={onZoom} />
    </div>
  );
}

function Gallery({ item, onZoom }) {
  const [i, setI] = useState(0);
  return (
    <div className="relative">
      <div onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]" data-testid={`feed-photos-${item.id}`}>
        {item.photos.map((p, k) => <Frame key={k} p={p} alt={`Photo ${k + 1}`} onZoom={onZoom} />)}
      </div>
      {item.photos.length > 1 && (
        <div className="pointer-events-none absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5" data-testid={`feed-photo-dots-${item.id}`}>
          {item.photos.map((_, k) => <span key={k} className={`h-2 w-2 rounded-full ${k === i ? "bg-white" : "bg-white/50"}`} />)}
        </div>
      )}
    </div>
  );
}

function PriorityPill({ priority }) {
  const { t } = useT();
  const p = PRIORITY[priority.level] || PRIORITY.UNRANKED;
  const rk = safetyReasonKey(priority);
  const text = rk ? `${t("pri.lvl.P1")}: ${t(rk)}` : priority.total != null ? `${t(`pri.lvl.${priority.level}`)} (${priority.total}/100)` : p.label;
  return <span data-testid={`priority-badge-${priority.level}`} className={`rounded-full border px-2.5 py-1 text-xs font-bold ${p.cls}`}>{text}</span>;
}

function Place({ item }) {
  const { t } = useT();
  const cat = t(`cat.${item.category}`, null, item.category);
  const Icon = CAT_ICON[item.category] || AlertCircle;
  return { cat, Icon };
}

export function FeedCard({ item, onOpen, onVoted }) {
  const { t } = useT();
  const [zoom, setZoom] = useState(null);
  const { cat, Icon } = Place({ item });
  const open = () => onOpen(item.id);
  const onZoom = (url, alt) => setZoom({ url, alt });
  const showBA = item.fixed || item.phase === "closure";
  const statusText = t(`st.${item.status}`, null, FRIENDLY_STATUS[item.status] || item.status);
  const catPill = (
    <span data-testid={`feed-category-${item.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-[#E7F7EA] px-2.5 py-1 text-sm font-semibold text-[#066932]"><Icon className="h-4 w-4" /> {cat}</span>
  );
  const title = <p data-testid={`feed-place-${item.id}`} className="mt-2 text-lg font-bold leading-snug text-[#0F172A]">{t("feed.titleAt", { cat, place: item.placeName })}</p>;
  const where = (
    <p data-testid={`feed-distance-${item.id}`} className="mt-1 flex items-start gap-1 text-sm text-[#475569]"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#07833F]" /> <span>{item.ward ? `${item.ward} · ` : ""}{t("feed.distShort", { m: item.distanceM })}</span></p>
  );
  const votes = <VoteButtons ticketId={item.id} channel="feed" phase={item.phase} myVote={item.myVote} mine={item.mine} panel testid={`feed-vote-${item.id}`} onVoted={(v) => onVoted(item.id, v)} />;
  const lightbox = zoom && <PhotoLightbox url={zoom.url} alt={zoom.alt} onClose={() => setZoom(null)} />;

  if (item.fixed) {
    return (
      <article data-testid={`feed-card-${item.id}`} className={card}>
        <BeforeAfter item={item} onZoom={onZoom} />
        <div role="button" tabIndex={0} onClick={open} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && open()} data-testid={`feed-open-${item.id}`} className="cursor-pointer p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {catPill}
            <span data-testid={`feed-fixed-time-${item.id}`} className="text-sm font-semibold text-[#07833F]">{t("feed.fixedAgo", { ago: formatDistanceToNow(new Date(item.fixedAt || item.createdAt), { addSuffix: true }) })}</span>
          </div>
          {title}
          {where}
          <p data-testid={`feed-confirmed-by-${item.id}`} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#475569]"><UserCheck className="h-4 w-4 text-[#07833F]" /> {t(`feed.by.${item.status}`, null, t("feed.by.VERIFIED_CLOSED"))}</p>
        </div>
        <div className="px-4 pb-4" data-testid={`feed-fixed-vote-${item.id}`}>
          {item.myFixVote ? <VoteBox testid={`feed-vote-${item.id}-answer`} choice={item.myFixVote} />
            : item.mine ? <VoteBox testid={`feed-vote-${item.id}-mine`} mine fixed />
            : <p data-testid={`feed-vote-${item.id}-closed`} className="rounded-xl bg-[#F3FAF6] px-4 py-3 text-sm font-semibold text-[#475569]">{t("vote.closed")}</p>}
        </div>
        {lightbox}
      </article>
    );
  }

  return (
    <article data-testid={`feed-card-${item.id}`} className={card}>
      {showBA ? <BeforeAfter item={item} onZoom={onZoom} /> : null}
      <div className={showBA ? "" : "md:flex"}>
        {!showBA && <div className="md:w-[260px] md:shrink-0"><Gallery item={item} onZoom={onZoom} /></div>}
        <div className="min-w-0 flex-1 p-4">
          <div role="button" tabIndex={0} onClick={open} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && open()} data-testid={`feed-open-${item.id}`} className="cursor-pointer">
            <div className="flex flex-wrap items-center gap-1.5">
              {catPill}
              {!showBA && <PriorityPill priority={item.priority} />}
              <span className="ml-auto text-xs text-[#475569]">{formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}</span>
            </div>
            {title}
            {where}
            {item.description && <p data-testid={`feed-description-${item.id}`} className="mt-1.5 line-clamp-2 text-sm text-[#475569]">{item.description}</p>}
            <span data-testid={`feed-status-${item.id}`} className={`mt-2 inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${statusClass(item.status)}`}>{statusText}</span>
          </div>
          <div className="mt-3">{votes}</div>
        </div>
      </div>
      {lightbox}
    </article>
  );
}

export const FeedCardSkeleton = () => (
  <div data-testid="feed-skeleton" className={`${card} md:flex`}>
    <div className="aspect-[4/3] min-h-[200px] animate-pulse bg-slate-200 md:w-[260px]" />
    <div className="flex-1 space-y-2 p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-slate-200" /><div className="h-5 w-2/3 animate-pulse rounded bg-slate-200" /><div className="h-12 animate-pulse rounded-xl bg-slate-100" /></div>
  </div>
);
