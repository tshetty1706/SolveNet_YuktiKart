import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LocationCheckCard } from "@/components/report/LocationCheckCard";
import { usePlaceName } from "@/lib/usePlaceName";
import { useGps } from "@/lib/useGps";
import { toast } from "sonner";
import { AlertTriangle, Camera as CameraIcon, Check, Copy, ListChecks, Loader2, MapPin, RefreshCw, Search, Send, ShieldAlert } from "lucide-react";
import { ReportSteps, StepHeading } from "@/components/report/ReportSteps";
import { useT } from "@/lib/i18n";
import { api, errMsg } from "@/lib/api";
import { useConfig } from "@/lib/useConfig";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import CameraCapture from "@/components/report/CameraCapture";
import HomePinPicker from "@/components/maps/HomePinPicker";
import { AiWhy } from "@/components/common/Badges";
import { fieldCls, outlineBtn, primaryBtn } from "@/components/common/ui-bits";

const CATS = ["ROAD_DAMAGE", "SOLID_WASTE", "DRAINAGE", "WATER_LEAKAGE", "OTHER"];
const PRESETS = [
  { key: "kalyan-east", label: "Inside Kalyan East ward", lat: 19.2100, lng: 73.1600 },
  { key: "kalyan-west", label: "Inside Kalyan West ward", lat: 19.2550, lng: 73.0950 },
  { key: "thane", label: "Inside Thane ward", lat: 19.2200, lng: 73.0100 },
  { key: "dombivli", label: "Inside Dombivli ward", lat: 19.1950, lng: 73.1000 },
  { key: "school", label: "Near Holy Cross School (Kalyan East)", lat: 19.24063, lng: 73.15036 },
  { key: "hospital", label: "Near Kalyan Nursing Hospital (Kalyan East)", lat: 19.24042, lng: 73.15057 },
  { key: "outside", label: "Outside covered wards (Pune)", lat: 18.5204, lng: 73.8567 },
];

function Done({ result }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.trackingId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.info(t("done.copyFail", { id: result.trackingId }));
    }
  };
  return (
    <div data-testid="report-success" className="sn-rise">
      <div className="rounded-2xl bg-emerald-50 p-5 ring-2 ring-emerald-400">
        <p className="inline-flex items-center gap-2 text-xl font-bold text-emerald-900"><Check className="h-6 w-6" /> {t("done.title")}</p>
        <p className="mt-3 text-base font-semibold text-slate-700">{t("done.idLabel")}</p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <span data-testid="tracking-id" className="font-mono text-3xl font-extrabold text-slate-900">{result.trackingId}</span>
          <button data-testid="copy-tracking-id" onClick={copy} className="inline-flex h-12 items-center gap-1 rounded-lg border-2 border-slate-400 bg-white px-3 text-base font-semibold">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? t("done.copied") : t("done.copy")}
          </button>
        </div>
        <div data-testid="result-next-steps" className="mt-4 rounded-xl bg-white p-4">
          <p className="flex items-center gap-2 text-lg font-bold text-slate-900"><ListChecks className="h-5 w-5 text-[#1D4ED8]" /> {t("done.nextTitle")}</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-base text-slate-800"><li>{t("done.next1")}</li><li>{t("done.next2")}</li><li>{t("done.next3")}</li></ol>
        </div>
        <dl className="mt-4 space-y-1 text-base text-slate-800">
          <div className="flex justify-between gap-3"><dt>{t("done.category")}</dt><dd data-testid="result-category" className="text-right">{result.categoryLabel}</dd></div>
          <div className="flex justify-between gap-3"><dt>{t("done.ward")}</dt><dd data-testid="result-ward" className="text-right">{result.ward || t("done.outside")}</dd></div>
          <div className="flex justify-between gap-3"><dt>{t("done.status")}</dt><dd data-testid="result-status" className="text-right font-semibold">{result.citizenStatus}</dd></div>
          <div className="flex justify-between gap-3"><dt>ID</dt><dd data-testid="result-ticket-id" className="font-mono font-semibold">{result.ticketId}</dd></div>
        </dl>
        <p data-testid="result-location" className="mt-3 text-base text-slate-800">
          {t("done.at", { place: result.placeName || result.ward || "…" })}
          {result.locationAccuracyM != null && ` · ${t("done.acc", { m: Math.round(result.locationAccuracyM) })}`}
        </p>
        <div data-testid="result-fusion" className="mt-3 rounded-lg bg-white p-3 text-base text-slate-800">
          <p className="text-sm font-semibold text-slate-600">{t("done.how")}</p>
          <p data-testid="result-fusion-reason" className="mt-1">{result.fusionReason}</p>
          {result.reviewRequired && <p data-testid="result-review-required" className="mt-1 font-semibold text-amber-900">{t("done.review")}</p>}
        </div>
        <p data-testid="result-evidence" className="mt-2 text-sm text-slate-700">{t("done.check")}: {result.evidenceReason}</p>
        <p data-testid="result-duplicate" className="mt-2 text-sm text-slate-700">
          {result.merged ? `${t("done.merged", { n: result.reportCount })} ` : ""}{result.duplicateReason}
        </p>
        <p data-testid="result-message" className="mt-4 text-base font-medium text-slate-900">{result.message}</p>
        <p className="mt-1 text-sm text-slate-700">{t("done.note")}</p>
      </div>
      {result.lowQuality && (
        <div data-testid="result-low-quality" className="mt-3 flex gap-2 rounded-lg bg-amber-50 p-3 text-base text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0" /> {t("done.blurry")}
        </div>
      )}
      <div className="mt-4 space-y-3">
        <Link to="/citizen/track" data-testid="report-track-link" className={primaryBtn}><Search className="h-5 w-5" /> {t("done.track")}</Link>
        <Link to="/citizen/notifications" data-testid="report-view-notifications" className={outlineBtn}>{t("done.alerts")}</Link>
        <Link to="/citizen" data-testid="report-back-home" className={outlineBtn}>{t("done.home")}</Link>
      </div>
    </div>
  );
}

const EditLink = ({ id, testid, label }) => (
  <button type="button" data-testid={testid} onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })} className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center text-base font-semibold text-[#1D4ED8] underline underline-offset-4">{label}</button>
);

export default function ReportPage() {
  const cfg = useConfig();
  const { t } = useT();
  const [photo, setPhoto] = useState(null);
  const [analysis, setAnalysis] = useState({ loading: false });
  const [category, setCategory] = useState(null);
  const [text, setText] = useState("");
  const [simulate, setSimulate] = useState(false);
  const [preset, setPreset] = useState("school");
  const [simAcc, setSimAcc] = useState(10);
  const [pin, setPin] = useState(null);
  const [pinConfirmed, setPinConfirmed] = useState(false);
  const [captureSource, setCaptureSource] = useState("in_app_camera");
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const capturedAt = useRef(null);
  const gps = useGps(!simulate, tick);

  const analyze = useCallback(async (blob) => {
    setAnalysis({ loading: true });
    try {
      const fd = new FormData();
      fd.append("photo", blob, "report.jpg");
      const r = (await api.post("/reports/analyze", fd)).data;
      setAnalysis({ loading: false, data: r });
      setCategory((c) => c || r.suggestion.category);
    } catch (e) {
      setAnalysis({ loading: false, error: errMsg(e, t("rep.analysisFail")) });
    }
  }, [t]);

  const onCapture = (blob, source = "in_app_camera") => {
    setCaptureSource(source);
    capturedAt.current = new Date().toISOString();
    setPhoto({ blob, url: URL.createObjectURL(blob) });
    setCategory(null);
    analyze(blob);
  };
  const retake = () => {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    setAnalysis({ loading: false });
    setPin(null);
    setPinConfirmed(false);
  };

  let loc = null;
  if (simulate) {
    const p = PRESETS.find((x) => x.key === preset);
    loc = { lat: p.lat, lng: p.lng, accuracy: simAcc, source: "simulated" };
  } else if (gps.status === "ok") loc = { lat: gps.lat, lng: gps.lng, accuracy: gps.accuracy, source: "gps" };
  else if (pin && pinConfirmed) loc = { lat: pin.lat, lng: pin.lng, accuracy: null, source: "pin" };

  const place = usePlaceName(loc, tick);
  const needPin = !simulate && ["denied", "unavailable", "timeout"].includes(gps.status);
  const recheck = () => { setPinConfirmed(false); setTick((t) => t + 1); };
  const scanning = analysis.loading || (!simulate && gps.status === "locating");
  const otherOk = category !== "OTHER" || text.trim().length >= 3;
  const canSubmit = photo && loc && category && otherOk && !busy && !analysis.loading;

  const submit = async () => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("photo", photo.blob, "report.jpg");
      fd.append("lat", loc.lat);
      fd.append("lng", loc.lng);
      if (loc.accuracy != null) fd.append("accuracy", loc.accuracy);
      fd.append("locationSource", loc.source);
      fd.append("category", category);
      fd.append("text", text);
      fd.append("capturedAt", capturedAt.current);
      fd.append("captureSource", captureSource);
      fd.append("placeName", place?.name || `${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}`);
      setResult((await api.post("/reports", fd)).data);
    } catch (e) {
      toast.error(errMsg(e, t("rep.sendFail")));
    } finally {
      setBusy(false);
    }
  };

  if (result) return <Done result={result} />;
  const step = !photo ? 1 : !loc ? 2 : !category || !otherOk ? 3 : 4;

  return (
    <div data-testid="report-page">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{t("rep.title")}</h1>
      <p className="mt-1 text-base text-slate-700">{t("rep.help")}</p>
      <ReportSteps current={step} />
      <p data-testid="privacy-notice" className="mt-4 flex gap-2 rounded-lg bg-blue-50 p-3 text-base text-blue-900">
        <ShieldAlert className="h-5 w-5 shrink-0" /> {t("rep.privacy")}
      </p>

      {!photo ? (
        <div className="mt-5">
          <StepHeading n={1} icon={CameraIcon} title={t("rep.s1")} />
          <CameraCapture onCapture={onCapture} allowGallery={!!cfg?.ALLOW_GALLERY_UPLOAD} />
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          <div id="report-step-1" className="scroll-mt-4">
            <StepHeading n={1} icon={CameraIcon} title={t("rep.s1")} />
            <img data-testid="photo-preview" src={photo.url} alt="" className="w-full rounded-xl object-cover" />
            <button data-testid="retake-button" onClick={retake} className="mt-2 inline-flex h-12 items-center gap-2 rounded-lg border-2 border-slate-300 bg-white px-4 text-base font-semibold">
              <RefreshCw className="h-4 w-4" /> {t("rep.retake")}
            </button>
          </div>

          <div id="report-step-2" className="scroll-mt-4"><StepHeading n={2} icon={MapPin} title={t("rep.s2")} help={t("rep.s2help")} />
          <LocationCheckCard id="top" loc={loc} place={place} status={gps.status} onRecheck={recheck} /></div>

          {scanning && (
            <div data-testid="analyzing-skeleton" className="space-y-2">
              <p className="inline-flex items-center gap-2 text-base font-medium text-slate-800"><Loader2 className="h-4 w-4 animate-spin" /> {t("rep.analyzing")}</p>
              <Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-2/3" />
            </div>
          )}

          {analysis.data?.lowQuality && (
            <div data-testid="low-quality-warning" className="flex gap-2 rounded-lg bg-amber-50 p-3 text-base text-amber-900">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <span>{t("rep.blurry")}</span>
            </div>
          )}
          {analysis.error && <p data-testid="analysis-error" className="rounded-lg bg-slate-100 p-3 text-base text-slate-800">{analysis.error}</p>}

          <section id="report-step-3" className="scroll-mt-4">
            <StepHeading n={3} icon={ListChecks} title={t("rep.s3")} help={t("rep.s3help")} />
            <div className="flex flex-wrap gap-2" data-testid="category-chips">
              {CATS.map((c) => (
                <button key={c} type="button" data-testid={`report-category-${c}`} onClick={() => { if (c !== category) setText(""); setCategory(c); }}
                  className={`min-h-[48px] rounded-full border-2 px-4 text-base font-semibold transition-colors ${category === c ? "border-[#1D4ED8] bg-[#1D4ED8] text-white" : "border-slate-300 bg-white text-slate-800"}`}>
                  {t(`cat.${c}`)}
                  {analysis.data?.suggestion.category === c && <span className="ml-1 text-sm opacity-90">· {t("rep.suggested")}</span>}
                </button>
              ))}
            </div>
            {analysis.data && (
              <div className="mt-3" data-testid="ai-suggestion">
                <AiWhy big mock={analysis.data.suggestion.mock} text={analysis.data.suggestion.category === "OTHER" ? t("rep.why.other") : t("rep.why.found", { cat: t(`cat.${analysis.data.suggestion.category}`).toLowerCase() })} />
              </div>
            )}
            {category === "OTHER" && (
              <textarea data-testid="report-other-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={3}
                placeholder={t("rep.otherPh")} aria-label={t("rep.otherPh")} className={`${fieldCls} mt-3 h-auto py-3`} />
            )}
          </section>

          {category !== "OTHER" && (
            <textarea data-testid="report-description" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={2}
              placeholder={t("rep.descPh")} aria-label={t("rep.descPh")} className={`${fieldCls} h-auto py-3`} />
          )}

          <section data-testid="location-section">
            {needPin && (
              <div data-testid="pin-fallback" className="mt-2">
                <p className="mb-2 text-base text-slate-800">
                  {gps.status === "denied" ? t("rep.pinDenied") : gps.status === "timeout" ? t("rep.pinTimeout") : t("rep.pinNone")} {t("rep.pinHelp")}
                </p>
                <HomePinPicker value={pin} onChange={(p) => { setPin(p); setPinConfirmed(false); }} />
                <button type="button" data-testid="pin-confirm-button" disabled={!pin || pinConfirmed} onClick={() => setPinConfirmed(true)}
                  className="mt-2 h-12 w-full rounded-lg bg-[#1D4ED8] px-4 text-base font-semibold text-white disabled:opacity-60">
                  {pinConfirmed ? t("rep.pinConfirmed") : t("rep.pinConfirm")}
                </button>
              </div>
            )}

            {cfg?.DEMO_MODE && (
              <div data-testid="simulate-panel" className="mt-3 rounded-xl border-2 border-dashed border-violet-300 bg-violet-50 p-3">
                <label className="flex items-center justify-between gap-3">
                  <span className="text-base font-semibold text-violet-900">{t("rep.sim")}</span>
                  <Switch data-testid="simulate-location-switch" checked={simulate} onCheckedChange={(v) => { setSimulate(v); setTick((t) => t + 1); }} />
                </label>
                {simulate && (
                  <div className="mt-3 space-y-2">
                    <select data-testid="simulate-preset-select" value={preset} onChange={(e) => setPreset(e.target.value)} className={`${fieldCls} h-12`}>
                      {PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
                    </select>
                    <select data-testid="simulate-accuracy-select" value={simAcc} onChange={(e) => setSimAcc(Number(e.target.value))} className={`${fieldCls} h-12`}>
                      <option value={10}>{t("rep.accGood")}</option>
                      <option value={80}>{t("rep.accWeak")}</option>
                    </select>
                  </div>
                )}
              </div>
            )}
          </section>

          <div data-testid="check-and-send">
            <StepHeading n={4} icon={Send} title={t("rep.s4")} help={t("rep.s4help")} />
            <ul className="divide-y divide-slate-200 rounded-xl border-2 border-blue-200 bg-white">
              <li className="flex items-center gap-3 p-3">
                <img data-testid="summary-photo" src={photo.url} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                <span className="flex-1 text-base text-slate-900">{t("rep.s1")}</span>
                <EditLink id="report-step-1" testid="edit-photo-link" label={t("rep.edit")} />
              </li>
              <li data-testid="summary-category" className="flex items-center gap-3 p-3">
                <ListChecks className="h-5 w-5 shrink-0 text-[#1D4ED8]" />
                <span className="flex-1 text-base font-semibold text-slate-900">{category ? t(`cat.${category}`) : t("rep.hint.cat")}</span>
                <EditLink id="report-step-3" testid="edit-category-link" label={t("rep.edit")} />
              </li>
              <li data-testid="location-summary" className="flex items-center gap-3 p-3">
                <MapPin className="h-5 w-5 shrink-0 text-[#1D4ED8]" />
                <span className="flex-1 text-base text-slate-900">{loc ? (loc.accuracy != null ? t("rep.from", { place: place?.name || "…", m: Math.round(loc.accuracy) }) : t("rep.fromPin", { place: place?.name || "…" })) : t("rep.hint.loc")}</span>
                <EditLink id="report-step-2" testid="edit-location-link" label={t("rep.editLoc")} />
              </li>
              {text.trim() && (
                <li data-testid="summary-description" className="flex items-start gap-3 p-3">
                  <span className="flex-1 whitespace-pre-line break-words text-base text-slate-800">{text.trim()}</span>
                  <EditLink id="report-step-3" testid="edit-description-link" label={t("rep.edit")} />
                </li>
              )}
            </ul>
          </div>

          <button data-testid="report-submit-button" onClick={submit} disabled={!canSubmit} className={primaryBtn}>
            {busy && <Loader2 className="h-5 w-5 animate-spin" />} {t("rep.submit")}
          </button>
          {!canSubmit && !busy && (
            <p data-testid="submit-hint" className="text-center text-base text-slate-700">
              {!loc ? (needPin ? t("rep.hint.pin") : t("rep.hint.loc")) : !category ? t("rep.hint.cat") : !otherOk ? t("rep.hint.other") : t("rep.hint.wait")}
            </p>
          )}
          {analysis.data?.suggestion.mock && (
            <p className="text-center text-sm text-slate-700">{t("rep.mockNote")}</p>
          )}
        </div>
      )}
    </div>
  );
}
