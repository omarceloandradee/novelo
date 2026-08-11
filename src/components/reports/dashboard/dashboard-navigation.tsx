"use client";

import { useEffect, useState } from "react";

import { PlatformIcon } from "@/components/shared/platform-icon";
import { cn } from "@/lib/utils";
import type { ReportDashboardPlatform } from "@/types/report-dashboard";

type DashboardNavigationProps = {
  platforms: ReportDashboardPlatform[];
  hasLeadSources: boolean;
};

export function DashboardNavigation({
  platforms,
  hasLeadSources,
}: DashboardNavigationProps) {
  const [activeSection, setActiveSection] = useState("visao-geral");

  useEffect(() => {
    const sectionIds = [
      "visao-geral",
      ...platforms.map((platform) => `plataforma-${platform.slug}`),
      ...(hasLeadSources ? ["origens-de-leads"] : []),
    ];

    const updateActiveSection = () => {
      const readingLine = 170;
      let nextSection = sectionIds[0];

      for (const sectionId of sectionIds) {
        const section = document.getElementById(sectionId);

        if (section && section.getBoundingClientRect().top <= readingLine) {
          nextSection = sectionId;
        }
      }

      setActiveSection((current) =>
        current === nextSection ? current : nextSection,
      );
    };

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);

    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, [hasLeadSources, platforms]);

  const linkClassName = (sectionId: string, hasIcon = false) =>
    cn(
      "shrink-0 rounded-full px-3 py-2 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
      hasIcon && "inline-flex items-center gap-2",
      activeSection === sectionId
        ? "bg-primary font-semibold text-white hover:bg-primary-hover active:bg-primary-active"
        : "font-medium text-muted-foreground hover:bg-secondary hover:text-primary dark:hover:bg-accent",
    );

  return (
    <nav
      className="report-navigation sticky top-4 z-20 mx-auto max-w-fit rounded-full bg-card/95 p-1.5 shadow-elevated backdrop-blur-xl"
      aria-label="Navegação pelas seções do relatório"
    >
      <div className="flex max-w-[calc(100vw-3rem)] gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <a
          href="#visao-geral"
          className={linkClassName("visao-geral")}
          aria-current={activeSection === "visao-geral" ? "location" : undefined}
          onClick={() => setActiveSection("visao-geral")}
        >
          Visão geral
        </a>
        {platforms.map((platform) => {
          const sectionId = `plataforma-${platform.slug}`;
          const isActive = activeSection === sectionId;

          return (
            <a
              key={platform.id}
              href={`#${sectionId}`}
              className={linkClassName(sectionId, true)}
              aria-current={isActive ? "location" : undefined}
              onClick={() => setActiveSection(sectionId)}
            >
              <PlatformIcon platform={platform.slug} size={20} />
              {platform.name}
            </a>
          );
        })}
        {hasLeadSources ? (
          <a
            href="#origens-de-leads"
            className={linkClassName("origens-de-leads")}
            aria-current={activeSection === "origens-de-leads" ? "location" : undefined}
            onClick={() => setActiveSection("origens-de-leads")}
          >
            Origem dos Leads
          </a>
        ) : null}
      </div>
    </nav>
  );
}
