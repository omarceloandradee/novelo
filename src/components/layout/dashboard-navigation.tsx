"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { mainNavigation } from "@/constants/navigation";
import { cn } from "@/lib/utils";

type DashboardNavigationProps = {
  onNavigate?: () => void;
};

export function DashboardNavigation({
  onNavigate,
}: DashboardNavigationProps) {
  const pathname = usePathname();

  return (
    <nav aria-label="Navegação principal" className="space-y-2">
      {mainNavigation.map((item) => {
        const isActive =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "group flex min-h-12 items-center gap-3 rounded-lg px-4 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
              isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground ring-1 ring-inset ring-white/15 shadow-[0_4px_12px_rgba(15,23,42,0.12)]"
                : "sidebar-interaction text-sidebar-foreground/75",
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
