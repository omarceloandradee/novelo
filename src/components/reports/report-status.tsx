import { StatusIndicator } from "@/components/shared/product-ui";
import { reportStatusLabels } from "@/lib/reports/format";
import type { ReportStatus } from "@/types/report";

const statusTones = {
  draft: "neutral",
  complete: "brand",
  published: "positive",
} as const satisfies Record<ReportStatus, "neutral" | "brand" | "positive">;

export function ReportStatusBadge({
  status,
  onDark = false,
  onBrandSurface = false,
}: {
  status: ReportStatus;
  onDark?: boolean;
  onBrandSurface?: boolean;
}) {
  return (
    <StatusIndicator tone={statusTones[status]} onDark={onDark} onBrandSurface={onBrandSurface}>
      {reportStatusLabels[status]}
    </StatusIndicator>
  );
}
