import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle } from "lucide-react";
import { api } from "@/lib/api";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { Skeleton } from "@/components/ui/skeleton";
import { cardCls } from "@/components/common/ui-bits";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/civic";

const COLORS = ["#1D4ED8", "#0F766E", "#B45309", "#7C3AED", "#BE123C", "#475569"];

function Chart(props) {
  return <ErrorBoundary name={`${props.title} chart`}><ChartBody {...props} /></ErrorBoundary>;
}

function ChartBody({ title, testid, data, label, horizontal }) {
  const rows = data.map((d) => ({ ...d, name: label?.[d.name] || d.name }));
  return (
    <section data-testid={testid} className={`${cardCls} p-4`}>
      <h2 className="mb-2 text-base font-bold text-slate-900">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-slate-600">No data yet.</p> : (
        <ResponsiveContainer width="100%" height={horizontal ? Math.max(180, rows.length * 38) : 240}>
          <BarChart data={rows} layout={horizontal ? "vertical" : "horizontal"} margin={{ left: horizontal ? 40 : 0, right: 12 }}>
            <CartesianGrid strokeDasharray="3 3" />
            {horizontal ? <><XAxis type="number" allowDecimals={false} /><YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} /></>
              : <><XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={60} /><YAxis allowDecimals={false} /></>}
            <Tooltip />
            <Bar dataKey="count" name="Tickets" radius={4}>{rows.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}

const Stat = ({ label, value, testid, tone = "text-slate-900" }) => (
  <div className={`${cardCls} p-4`}>
    <p className="text-xs font-semibold text-slate-600">{label}</p>
    <p data-testid={testid} className={`text-2xl font-extrabold ${tone}`}>{value}</p>
  </div>
);

export default function InsightsPage() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => { api.get("/analytics/insights").then((r) => setD(r.data)).catch(() => setErr(true)); }, []);
  if (err) return <p data-testid="insights-error" className="rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-900">We could not load insights right now. Please refresh the page.</p>;
  if (!d) return <div data-testid="insights-loading" className="space-y-3">{[0, 1, 2].map((k) => <Skeleton key={k} className="h-40 w-full rounded-2xl" />)}</div>;
  const closure = [{ name: "Closed-Verified", value: d.closure.verified }, { name: "Closed-Unverified", value: d.closure.unverified }];
  const hasClosure = d.closure.verified + d.closure.unverified > 0;
  return (
    <div data-testid="insights-page">
      <h1 className="mb-1 text-2xl font-bold text-slate-900">Insights</h1>
      <p className="mb-4 text-slate-600">{d.total} tickets in your scope, {d.open} open.</p>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Needing a decision now (disputed, rejected, unclear)" value={d.escalated.current} testid="insight-escalated" tone="text-rose-700" />
        <Stat label="Reopened cases" value={d.reopened} testid="insight-reopened" />
        <Stat label="Average time to resolution" testid="insight-resolution"
          value={d.resolution.avgHours != null ? `${d.resolution.avgHours >= 48 ? `${(d.resolution.avgHours / 24).toFixed(1)} days` : `${d.resolution.avgHours} h`}` : "not enough data yet"} />
        <Stat label="Open tickets" value={d.open} testid="insight-open" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Chart title="Tickets by category" testid="chart-category" data={d.byCategory} label={CATEGORY_LABELS} />
        <Chart title="Tickets by department" testid="chart-department" data={d.byDepartment} horizontal />
        <Chart title="Tickets by status" testid="chart-status" data={d.byStatus} label={STATUS_LABELS} horizontal />
        <Chart title="Open workload per department" testid="chart-workload-department" data={d.workloadByDepartment} horizontal />
        <Chart title="Open workload per worker" testid="chart-workload-worker" data={d.workloadByWorker} horizontal />
        <ErrorBoundary name="closure chart"><section data-testid="chart-closure" className={`${cardCls} p-4`}>
          <h2 className="mb-2 text-base font-bold text-slate-900">Closed-Verified vs Closed-Unverified</h2>
          {!hasClosure ? <p className="text-sm text-slate-600">No closed tickets yet.</p> : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart><Pie data={closure} dataKey="value" nameKey="name" label>{closure.map((_, i) => <Cell key={i} fill={["#059669", "#B45309"][i]} />)}</Pie><Tooltip /><Legend /></PieChart>
            </ResponsiveContainer>
          )}
          <p className="mt-1 text-xs text-slate-600" data-testid="closure-legend">Verified: closed, neighbours or admin confirmed. Unverified: reporter only, or inconclusive.</p>
        </section></ErrorBoundary>
        <section data-testid="mapping-errors" className={`${cardCls} p-4 lg:col-span-2`}>
          <h2 className="mb-2 text-base font-bold text-slate-900">Mapping errors</h2>
          {d.mappingErrors.length === 0 ? <p className="text-sm text-slate-600">No routing mismatches recorded.</p> : (
            <ul className="space-y-2">
              {d.mappingErrors.map((m) => (
                <li key={`${m.originalCategory}-${m.originalDepartment}-${m.correctDepartment}`} data-testid={`mapping-error-${m.originalCategory}`} className="flex flex-wrap items-center gap-2 text-sm text-slate-800">
                  <span className="font-semibold">{CATEGORY_LABELS[m.originalCategory] || m.originalCategory}</span>: {m.originalDepartment} → {m.correctDepartment}
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold">{m.count} {m.count === 1 ? "time" : "times"}</span>
                  {(m.flagged || m.count >= 3) && <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-900"><AlertTriangle className="h-3 w-3" /> Flagged: fix the default routing</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
