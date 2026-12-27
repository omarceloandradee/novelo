"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import { createDashboardPeriodHref, type DashboardPeriod } from "@/lib/dashboard/period-selection";

export function useDashboardPeriodNavigation() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function navigateToPeriod(period: DashboardPeriod) {
    startTransition(() => {
      router.push(createDashboardPeriodHref(period), { scroll: false });
    });
  }

  return { isPending, navigateToPeriod };
}
