import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Home, Loader2, MapPinOff, Sparkles } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { CATEGORY_LABELS } from "@/lib/civic";
import TicketDetail from "@/components/tickets/TicketDetail";
import { FeedCard, FeedCardSkeleton } from "@/components/feed/FeedCard";
import { cardCls } from "@/components/common/ui-bits";

const SORTS = [{ key: "newest", label: "Newest" }, { key: "priority", label: "Priority" }, { key: "nearest", label: "Nearest" }];

function useFeed(sort, category, nonce) {
  const [st, setSt] = useState({ items: [], cursor: null, loading: true, more: false });
  const load = useCallback(async (cursor, alive = () => true) => {
    try {
      const r = (await api.get("/feed", { params: { sort, category: category || undefined, cursor: cursor || undefined } })).data;
      if (!alive()) return;
      setSt((s) => ({ items: cursor ? [...s.items, ...r.items] : r.items, cursor: r.nextCursor, loading: false, more: false,
        needsHomePin: r.needsHomePin, radiusM: r.radiusM }));
    } catch (e) {
      if (alive()) setSt((s) => ({ ...s, loading: false, more: false, error: errMsg(e, "We could not load the feed. Pull down or refresh to try again.") }));
    }
  }, [sort, category]);
  useEffect(() => {
    let on = true;
    setSt({ items: [], cursor: null, loading: true, more: false });
    load(null, () => on);
    return () => { on = false; };
  }, [load, nonce]);
  const loadMore = () => {
    if (!st.cursor || st.more) return;
    setSt((s) => ({ ...s, more: true }));
    load(st.cursor);
  };
  const setVote = (id, v) => setSt((s) => ({ ...s, items: s.items.map((it) => (it.id === id ? { ...it, myVote: v } : it)) }));
  return { st, loadMore, setVote };
}

function Empty({ needsHomePin, radiusM }) {
  if (needsHomePin) {
    return (
      <div data-testid="feed-no-home-pin" className={`${cardCls} flex flex-col items-center gap-2 p-8 text-center`}>
        <MapPinOff className="h-8 w-8 text-slate-500" />
        <p className="font-semibold text-slate-900">Set your home locality to see nearby issues</p>
        <Link to="/citizen/profile" data-testid="feed-set-home-pin" className="mt-2 inline-flex h-12 items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 font-semibold text-white"><Home className="h-4 w-4" /> Set home locality</Link>
      </div>
    );
  }
  return (
    <div data-testid="feed-empty" className={`${cardCls} flex flex-col items-center gap-2 p-8 text-center`}>
      <Sparkles className="h-8 w-8 text-emerald-500" />
      <p className="font-semibold text-slate-900">No issues near your home. Nice!</p>
      <p className="text-sm text-slate-600">We show issues within {radiusM || 100} m of your home pin.</p>
    </div>
  );
}

export default function FeedPage() {
  const [sort, setSort] = useState("newest");
  const [category, setCategory] = useState("");
  const [nonce, setNonce] = useState(0);
  const [openId, setOpenId] = useState(null);
  const { st, loadMore, setVote } = useFeed(sort, category, nonce);
  const sentinel = useRef(null);
  const more = useRef(loadMore);
  more.current = loadMore;

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return undefined;
    const io = new IntersectionObserver((es) => es[0].isIntersecting && more.current(), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [st.loading]);

  const chip = (on) => `h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${on ? "border-[#1D4ED8] bg-[#1D4ED8] text-white" : "border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50"}`;
  return (
    <div data-testid="feed-page">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Nearby feed</h1>
      <p className="mt-1 text-sm text-slate-600">Issues around your home pin. Your exact location is never shown to anyone.</p>
      <div role="tablist" data-testid="feed-sort-tabs" className="mt-4 grid grid-cols-3 rounded-xl bg-slate-200/70 p-1">
        {SORTS.map((s) => (
          <button key={s.key} role="tab" type="button" aria-selected={sort === s.key} data-testid={`feed-sort-${s.key}`} onClick={() => setSort(s.key)}
            className={`h-12 rounded-lg text-sm font-semibold transition-colors ${sort === s.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}>{s.label}</button>
        ))}
      </div>
      <div data-testid="feed-category-chips" className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        <button type="button" data-testid="feed-chip-all" onClick={() => setCategory("")} className={chip(!category)}>All</button>
        {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
          <button key={k} type="button" data-testid={`feed-chip-${k}`} onClick={() => setCategory(k)} className={chip(category === k)}>{v}</button>
        ))}
      </div>
      <div className="mt-4 space-y-5" data-testid="feed-list">
        {st.loading && [0, 1].map((k) => <FeedCardSkeleton key={k} />)}
        {st.error && <p data-testid="feed-error" className="rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-900">{st.error} <button type="button" className="underline" onClick={() => setNonce((n) => n + 1)}>Retry</button></p>}
        {!st.loading && !st.error && st.items.length === 0 && <Empty needsHomePin={st.needsHomePin} radiusM={st.radiusM} />}
        {st.items.map((it) => <FeedCard key={it.id} item={it} onOpen={setOpenId} onVoted={setVote} />)}
        {st.more && <p data-testid="feed-loading-more" className="flex justify-center py-3 text-sm text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading more…</p>}
        {!st.loading && st.items.length > 0 && !st.cursor && <p data-testid="feed-end" className="py-3 text-center text-xs text-slate-500">You are all caught up.</p>}
        <div ref={sentinel} data-testid="feed-sentinel" className="h-1" />
      </div>
      <TicketDetail open={!!openId} onClose={() => setOpenId(null)} mode="feed" id={openId} />
    </div>
  );
}
