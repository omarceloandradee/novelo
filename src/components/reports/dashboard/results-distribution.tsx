import { comparableResults } from "@/lib/reports/visualizations";
import type { ReportDashboardData } from "@/types/report-dashboard";

export function ResultsDistribution({ data }: { data: ReportDashboardData }) {
  const { positive, negative, neutral } = comparableResults(data);
  const total = positive + negative + neutral;
  if (!total) return <p className="text-sm text-muted-foreground">Nenhum indicador comparável neste período.</p>;

  const segments = [
    { name: "Positivos", value: positive, color: "var(--positive-indicator)", start: 0 },
    { name: "Negativos", value: negative, color: "var(--negative-indicator)", start: positive },
    { name: "Neutros", value: neutral, color: "var(--muted-foreground)", start: positive + negative },
  ];
  const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

  return (
    <div className="report-avoid-break flex flex-wrap items-center gap-x-8 gap-y-4">
      <div className="flex shrink-0 flex-col items-center gap-2">
        <div className="relative grid size-36 place-items-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
          {segments.filter(({ value }) => value > 0).map(({ name, value, color, start }) => (
            <circle key={name} cx="50" cy="50" r="40" pathLength="100" fill="none" stroke={color}
              strokeWidth="9" strokeDasharray={[(value / total) * 100, 100].join(" ")}
              strokeDashoffset={-(start / total) * 100} />
          ))}
        </svg>
          <strong
            className="max-w-[6.25rem] truncate text-center font-heading font-bold tabular-nums tracking-tight"
            style={{ fontSize: `${Math.max(14, Math.min(30, 30 - (String(total).length - 2) * 3))}px` }}
            title={new Intl.NumberFormat("pt-BR").format(total)}
          >
            {new Intl.NumberFormat("pt-BR").format(total)}
          </strong>
        </div>
        <span className="text-xs text-muted-foreground">indicadores comparáveis</span>
      </div>
      <ul className="min-w-40 flex-1 space-y-2 text-sm">
        {segments.map(({ name, value, color }) => (
          <li key={name} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: color }} />{name}</span>
            <span className="tabular-nums">{value} <span className="text-muted-foreground">({percent.format(value / total)})</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
