"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Text as ChartText,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { KeyboardEvent } from "react";
import type { XAxisTickContentProps } from "recharts";

import { useDashboardPeriodNavigation } from "@/components/dashboard/use-dashboard-period-navigation";
import { dashboardPeriodFromPeriodStart } from "@/lib/dashboard/period-selection";

type MonthlyReport = {
  periodStart: string;
  totalReports: number;
};

type MonthlyReportChartPoint = MonthlyReport & {
  axisLabel: string;
  fullMonthLabel: string;
  isSelectedPeriod: boolean;
};

type MonthAxisTickProps = XAxisTickContentProps & {
  month: MonthlyReportChartPoint;
  onSelect: () => void;
};

function capitalize(value: string) {
  return value.charAt(0).toLocaleUpperCase("pt-BR") + value.slice(1);
}

function formatMonth(periodStart: string) {
  const [year, month] = periodStart.split("-").map(Number);
  return new Date(year, month - 1, 1, 12);
}

function MonthAxisTick({
  x,
  y,
  textAnchor,
  verticalAnchor,
  month,
  onSelect,
}: MonthAxisTickProps) {
  function handleKeyDown(event: KeyboardEvent<SVGGElement>) {
    if (event.key !== "Enter" && event.key !== " ") return;

    event.preventDefault();
    onSelect();
  }

  const reportCount = `${month.totalReports} ${month.totalReports === 1 ? "relatório" : "relatórios"}`;

  return (
    <g
      role="button"
      tabIndex={0}
      focusable="true"
      aria-label={`Selecionar ${month.fullMonthLabel}: ${reportCount}`}
      aria-pressed={month.isSelectedPeriod}
      className="group cursor-pointer select-none outline-none transition-opacity duration-150 hover:opacity-70 focus-visible:opacity-70 motion-reduce:transition-none"
      onClick={onSelect}
      onKeyDown={handleKeyDown}
    >
      <title>{`${month.fullMonthLabel}: ${reportCount}. Selecionar período.`}</title>
      <ChartText
        x={x}
        y={y}
        textAnchor={textAnchor}
        verticalAnchor={verticalAnchor}
        fill="#111111"
        fontSize={11}
        fontWeight={500}
        className="group-focus-visible:underline group-focus-visible:decoration-2"
      >
        {month.axisLabel}
      </ChartText>
    </g>
  );
}

export function MonthlyReportsChart({
  months,
  selectedPeriodStart,
}: {
  months: MonthlyReport[];
  selectedPeriodStart: string;
}) {
  const { isPending, navigateToPeriod } = useDashboardPeriodNavigation();
  const chartData: MonthlyReportChartPoint[] = months.map((month) => {
    const date = formatMonth(month.periodStart);
    const shortMonth = new Intl.DateTimeFormat("pt-BR", {
      month: "short",
    })
      .format(date)
      .replace(/\.$/, "");

    return {
      ...month,
      axisLabel: `${capitalize(shortMonth)}/${String(date.getFullYear()).slice(-2)}`,
      fullMonthLabel: capitalize(
        new Intl.DateTimeFormat("pt-BR", {
          month: "long",
          year: "numeric",
        }).format(date),
      ),
      isSelectedPeriod: month.periodStart === selectedPeriodStart,
    };
  });
  const chartDescription = chartData
    .map(({ fullMonthLabel, totalReports }) => `${fullMonthLabel}: ${totalReports}`)
    .join(". ");
  const hasReports = chartData.some((month) => month.totalReports > 0);

  function selectPeriod(month: MonthlyReportChartPoint) {
    const period = dashboardPeriodFromPeriodStart(month.periodStart);
    if (period) navigateToPeriod(period);
  }

  return (
    <figure
      className="min-w-0"
      aria-label="Histórico mensal de relatórios"
      aria-busy={isPending}
    >
      <figcaption className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-sm font-semibold text-brand-black">
          Histórico de relatórios
        </span>
        <span className="text-xs font-medium text-brand-black/65">
          Últimos 6 meses
        </span>
      </figcaption>
      <p id="monthly-reports-chart-description" className="sr-only">
        Foque o rótulo de um mês e pressione Enter ou Espaço para selecionar o período. Quantidade de relatórios:
        {" "}
        {chartDescription}.
      </p>
      <div className="h-44 w-full sm:h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 12, right: 8, bottom: 0, left: 0 }}
            barCategoryGap="24%"
            accessibilityLayer
            aria-label="Relatórios por mês nos últimos seis meses"
            aria-describedby="monthly-reports-chart-description"
          >
            <CartesianGrid
              vertical={false}
              stroke="rgba(0, 0, 0, 0.18)"
              strokeDasharray="3 5"
            />
            <XAxis
              dataKey="axisLabel"
              axisLine={false}
              tickLine={false}
              interval={0}
              height={30}
              tick={(tickProps) => {
                const month = chartData[tickProps.index];
                if (!month) return null;

                return (
                  <MonthAxisTick
                    {...tickProps}
                    month={month}
                    onSelect={() => selectPeriod(month)}
                  />
                );
              }}
            />
            <YAxis hide allowDecimals={false} domain={[0, "dataMax + 1"]} />
            <Tooltip
              cursor={{ fill: "rgba(0, 0, 0, 0.06)" }}
              isAnimationActive={false}
              content={({ active, activeIndex, payload }) => {
                const point = payload?.[0]?.payload as
                  | MonthlyReportChartPoint
                  | undefined;

                if (!active || !point) return null;
                const alignLeft = Number(activeIndex) >= 4;

                return (
                  <div
                    className={`rounded-lg bg-brand-black px-3 py-2 text-brand-white shadow-floating ${
                      alignLeft ? "-translate-x-full" : ""
                    }`}
                  >
                    <p className="text-xs font-semibold text-brand-lime">
                      {point.fullMonthLabel}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-brand-white">
                      {point.totalReports} {point.totalReports === 1 ? "relatório" : "relatórios"}
                    </p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="totalReports"
              radius={[7, 7, 0, 0]}
              maxBarSize={42}
              isAnimationActive={false}
              className="cursor-pointer"
            >
              {chartData.map((month) => (
                <Cell
                  key={month.periodStart}
                  fill={month.isSelectedPeriod ? "var(--brand-black)" : "var(--neutral-700)"}
                  className="cursor-pointer transition-[fill,opacity] duration-200 hover:opacity-75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                  onClick={() => selectPeriod(month)}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {!hasReports ? (
        <p className="mt-1 text-xs text-brand-black/70">
          Sem relatórios no período
        </p>
      ) : null}
    </figure>
  );
}
