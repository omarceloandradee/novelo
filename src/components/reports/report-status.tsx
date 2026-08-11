import { Badge } from "@/components/ui/badge";
import { reportStatusLabels } from "@/lib/reports/format";
import type { ReportStatus } from "@/types/report";

const statusClasses: Record<ReportStatus, string> = {
  draft: "border-border bg-muted text-muted-foreground",
  complete: "border-primary/20 bg-primary/5 text-primary",
  published: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300",
};

const dotClasses: Record<ReportStatus, string> = {
  draft: "bg-muted-foreground/55",
  complete: "bg-primary",
  published: "bg-emerald-500",
};

const darkDotClasses: Record<ReportStatus, string> = {
  draft: "bg-white/50",
  complete: "bg-novelo-lilac",
  published: "bg-emerald-300",
};

export function ReportStatusBadge({
  status,
  onDark = false,
}: {
  status: ReportStatus;
  onDark?: boolean;
}) {
  return (
    <Badge
      variant="outline"
      className={`rounded-full px-3 ${onDark ? "border-white/10 bg-white/[0.08] text-white/75" : statusClasses[status]}`}
    >
      <span className={`size-1.5 rounded-full ${onDark ? darkDotClasses[status] : dotClasses[status]}`} aria-hidden="true" />
      {reportStatusLabels[status]}
    </Badge>
  );
}
