"use client";

import { useDashboardPeriodNavigation } from "@/components/dashboard/use-dashboard-period-navigation";
import { MonthYearPicker } from "@/components/shared/month-year-picker";
import type { DashboardPeriod } from "@/lib/dashboard/period-selection";

type DashboardPeriodPickerProps = {
  selectedPeriod: DashboardPeriod;
  currentPeriod: DashboardPeriod;
};

export function DashboardPeriodPicker({
  selectedPeriod,
  currentPeriod,
}: DashboardPeriodPickerProps) {
  const { isPending, navigateToPeriod } = useDashboardPeriodNavigation();

  return (
    <MonthYearPicker
      value={selectedPeriod}
      currentPeriod={currentPeriod}
      onApply={navigateToPeriod}
      triggerVariant="dashboard"
      triggerId="dashboard-period"
      isPending={isPending}
    />
  );
}
