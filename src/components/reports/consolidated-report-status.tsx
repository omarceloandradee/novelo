import { Badge } from "@/components/ui/badge";
import type { ConsolidatedReportStatus } from "@/types/database";

const labels: Record<ConsolidatedReportStatus, string> = {
  draft: "Rascunho",
  published: "Publicado",
};

const classes: Record<ConsolidatedReportStatus, string> = {
  draft: "border-border bg-muted text-muted-foreground",
  published:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300",
};

export function ConsolidatedReportStatusBadge({
  status,
}: {
  status: ConsolidatedReportStatus;
}) {
  return (
    <Badge variant="outline" className={`rounded-full px-3 ${classes[status]}`}>
      <span
        className={`size-1.5 rounded-full ${status === "published" ? "bg-emerald-500" : "bg-muted-foreground/55"}`}
        aria-hidden="true"
      />
      {labels[status]}
    </Badge>
  );
}
