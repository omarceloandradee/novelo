import Link from "next/link";

import { cn } from "@/lib/utils";

export function ReportsLibraryTabs({
  activeTab,
}: {
  activeTab: "monthly" | "consolidated";
}) {
  const tabClassName = (active: boolean) =>
    cn(
      "rounded-md px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
      active
        ? "bg-primary text-primary-foreground"
        : "text-muted-foreground hover:bg-accent hover:text-foreground",
    );

  return (
    <nav
      className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-border bg-surface-soft p-1"
      aria-label="Tipo de relat\u00f3rio"
    >
      <Link
        href="/relatorios"
        aria-current={activeTab === "monthly" ? "page" : undefined}
        className={tabClassName(activeTab === "monthly")}
      >
        {"Relat\u00f3rios mensais"}
      </Link>
      <Link
        href="/relatorios?tipo=consolidados"
        aria-current={activeTab === "consolidated" ? "page" : undefined}
        className={tabClassName(activeTab === "consolidated")}
      >
        Consolidados
      </Link>
    </nav>
  );
}
