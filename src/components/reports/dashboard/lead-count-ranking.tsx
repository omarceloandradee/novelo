import { leadCountRanking } from "@/lib/reports/visualizations";
import type { ReportDashboardLeadSourceGroup } from "@/types/report-dashboard";

export function LeadCountRanking({ groups, print = false }: { groups: ReportDashboardLeadSourceGroup[]; print?: boolean }) {
  const ranking = leadCountRanking(groups);
  if (!ranking.length) return null;

  const max = ranking[0].value;
  const format = new Intl.NumberFormat("pt-BR");
  return (
    <section className={print ? "print-lead-ranking p-6" : "surface-panel p-5 sm:p-7"}>
      <h2 className="font-heading text-xl font-bold">Leads por origem</h2>
      <ol className="mt-4 space-y-2">
        {ranking.map(({ id, name, value }) => (
          <li key={id} className="report-avoid-break grid grid-cols-[minmax(0,1fr)_minmax(1rem,2fr)_auto] items-center gap-3 text-sm">
            <span className="wrap-break-word">{name}</span>
            <div aria-hidden="true" className="h-2 rounded-full bg-muted">
              <div className="h-full rounded-full bg-chart-current" style={{ width: (max ? value / max * 100 : 0) + "%" }} />
            </div>
            <span className="font-semibold tabular-nums">{format.format(value)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
