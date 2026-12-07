import { MASTER_DEPARTMENTS, MASTER_PRIORITIES, MASTER_WARDS } from "@/lib/masterData";
import { PRIORITY } from "@/lib/civic";

const th = "px-4 py-2.5 text-left text-xs font-bold uppercase tracking-wide text-slate-600";
const td = "px-4 py-3 text-sm text-slate-800";

const Table = ({ id, title, note, head, children }) => (
  <section data-testid={id} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="px-4 pt-4"><h2 className="text-lg font-bold text-[#0F172A]">{title}</h2><p className="text-sm text-[#475569]">{note}</p></div>
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[320px]">
        <thead className="bg-[#F3FAF6]"><tr>{head.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  </section>
);

export default function MasterDataPage() {
  return (
    <div data-testid="admin-master-data" className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0F172A]">Master Data</h1>
        <p className="text-[#475569]">Read-only reference lists that SolveNet uses to route and rank reports.</p>
      </div>
      <Table id="master-wards" title="Wards covered" note="Reports inside these wards are routed to the ward's admin." head={["#", "Ward"]}>
        {MASTER_WARDS.map((w, i) => <tr key={w}><td className={td}>{i + 1}</td><td className={`${td} font-semibold`}>{w}</td></tr>)}
      </Table>
      <Table id="master-departments" title="Departments and categories" note="Each category is sent to one department." head={["Department", "Categories routed to it"]}>
        {MASTER_DEPARTMENTS.map((d) => <tr key={d.name}><td className={`${td} font-semibold`}>{d.name}</td><td className={td}>{d.categories.join(", ")}</td></tr>)}
      </Table>
      <Table id="master-priorities" title="Priority levels" note="The priority score runs from 0 to 100." head={["Level", "Name", "Score range"]}>
        {MASTER_PRIORITIES.map((p) => (
          <tr key={p.level}>
            <td className={td}><span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${PRIORITY[p.level].cls}`}>{p.level}</span></td>
            <td className={`${td} font-semibold`}>{p.name}</td><td className={td}>{p.range}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
