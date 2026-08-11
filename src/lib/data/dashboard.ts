import "server-only";

import {
  buildDashboardOverview,
  getDashboardMonthRange,
} from "@/lib/dashboard/overview";
import { requireAuthenticatedClient } from "@/lib/supabase/auth";

export async function getDashboardData(referenceDate = new Date()) {
  const supabase = await requireAuthenticatedClient();
  const range = getDashboardMonthRange(referenceDate);

  const [reportsResult, activeClientsResult] = await Promise.all([
    supabase
      .from("reports")
      .select("period_start, status")
      .gte("period_start", range.historyStart)
      .lt("period_start", range.nextPeriodStart),
    supabase
      .from("clients")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true),
  ]);

  if (reportsResult.error) throw new Error(reportsResult.error.message);
  if (activeClientsResult.error) {
    throw new Error(activeClientsResult.error.message);
  }

  return buildDashboardOverview(
    reportsResult.data ?? [],
    activeClientsResult.count ?? 0,
    range,
  );
}
