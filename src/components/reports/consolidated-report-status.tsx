import { StatusIndicator } from "@/components/shared/product-ui";
import { consolidatedReportStatusLabels } from "@/lib/reports/format";
import type { ConsolidatedReportStatus } from "@/types/database";

export function ConsolidatedReportStatusBadge({
  status,
  onBrandSurface = false,
}: {
  status: ConsolidatedReportStatus;
  onBrandSurface?: boolean;
}) {
  return (
    <StatusIndicator tone={status === "published" ? "positive" : "neutral"} onBrandSurface={onBrandSurface}>
      {consolidatedReportStatusLabels[status]}
    </StatusIndicator>
  );
}
