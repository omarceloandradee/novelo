import {
  ArrowDownRight,
  ArrowUpRight,
  CircleMinus,
  CircleSlash2,
  Info,
} from "lucide-react";

import { cn } from "@/lib/utils";
import type { ComparisonState } from "@/lib/reports/comparison";

const statePresentation: Record<
  ComparisonState,
  { label: string; className: string; Icon: typeof ArrowUpRight }
> = {
  positive: {
    label: "Resultado positivo",
    className: "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300",
    Icon: ArrowUpRight,
  },
  negative: {
    label: "Resultado negativo",
    className: "border-red-200/80 bg-red-50 text-red-700 dark:border-red-400/25 dark:bg-red-400/10 dark:text-red-300",
    Icon: ArrowDownRight,
  },
  neutral: {
    label: "Variação neutra",
    className: "border-border bg-muted/50 text-muted-foreground",
    Icon: CircleMinus,
  },
  no_change: {
    label: "Sem variação",
    className: "border-border bg-muted/50 text-muted-foreground",
    Icon: CircleMinus,
  },
  no_previous: {
    label: "Sem referência",
    className: "border-border bg-muted/35 text-muted-foreground",
    Icon: Info,
  },
  not_filled: {
    label: "Aguardando valor",
    className: "border-border bg-muted/35 text-muted-foreground",
    Icon: CircleSlash2,
  },
};

export function ComparisonIndicator({
  state,
  value,
}: {
  state: ComparisonState;
  value: string;
}) {
  const presentation = statePresentation[state];
  const Icon = presentation.Icon;

  return (
    <div className={cn("w-fit min-w-28 space-y-1 rounded-xl border px-3 py-2 text-sm", presentation.className)}>
      <p className="font-medium tabular-nums">{value}</p>
      <p className="flex items-center gap-1 text-xs">
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        {presentation.label}
      </p>
    </div>
  );
}
