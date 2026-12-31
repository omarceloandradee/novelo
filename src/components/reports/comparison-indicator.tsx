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
  { label: string; tone: string; surface: string; Icon: typeof ArrowUpRight }
> = {
  positive: {
    label: "Resultado positivo",
    tone: "text-positive",
    surface: "border-positive/20 bg-positive-soft",
    Icon: ArrowUpRight,
  },
  negative: {
    label: "Resultado negativo",
    tone: "text-negative",
    surface: "border-negative/20 bg-negative-soft",
    Icon: ArrowDownRight,
  },
  neutral: {
    label: "Variação neutra",
    tone: "text-muted-foreground",
    surface: "border-border bg-muted/50",
    Icon: CircleMinus,
  },
  no_change: {
    label: "Sem variação",
    tone: "text-muted-foreground",
    surface: "border-border bg-muted/50",
    Icon: CircleMinus,
  },
  no_previous: {
    label: "Sem referência",
    tone: "text-muted-foreground",
    surface: "border-border bg-muted/35",
    Icon: Info,
  },
  not_filled: {
    label: "Aguardando valor",
    tone: "text-muted-foreground",
    surface: "border-border bg-muted/35",
    Icon: CircleSlash2,
  },
};

export function ComparisonIndicator({
  state,
  value,
  variant = "card",
  variation,
}: {
  state: ComparisonState;
  value: string;
  variant?: "card" | "inline" | "compact";
  variation?: number;
}) {
  const presentation = statePresentation[state];
  const Icon = variation === undefined ? presentation.Icon : variation > 0 ? ArrowUpRight : variation < 0 ? ArrowDownRight : CircleMinus;

  if (variant === "compact") {
    const direction = variation === undefined || variation === 0 ? "Sem mudança" : variation > 0 ? "Aumento" : "Redução";
    return (
      <span className={cn("inline-flex min-w-0 items-center gap-1 text-sm font-semibold tabular-nums", presentation.tone)}>
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        <span className="wrap-break-word">{value}</span>
        <span className="sr-only">{direction}. {presentation.label}.</span>
      </span>
    );
  }

  if (variant === "inline") {
    return (
      <div className="flex min-w-0 items-start gap-2">
        <Icon className={cn("mt-0.5 size-4 shrink-0", presentation.tone)} aria-hidden="true" />
        <div className="min-w-0">
          <p className={cn("text-sm font-semibold wrap-break-word tabular-nums", presentation.tone)}>{value}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{presentation.label}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("w-fit min-w-28 space-y-1 rounded-xl border px-3 py-2 text-sm", presentation.tone, presentation.surface)}>
      <p className="font-medium tabular-nums">{value}</p>
      <p className="flex items-center gap-1 text-xs">
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        {presentation.label}
      </p>
    </div>
  );
}
