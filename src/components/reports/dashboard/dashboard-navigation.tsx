"use client";

import { useEffect, useState } from "react";

import { PlatformIcon } from "@/components/shared/platform-icon";
import { getReportSectionId } from "@/lib/reports/anchors";
import { cn } from "@/lib/utils";
import type {
  ReportDashboardLeadSource,
  ReportDashboardLeadSourceGroup,
  ReportDashboardPlatform,
} from "@/types/report-dashboard";

type DashboardNavigationProps = {
  platforms: ReportDashboardPlatform[];
  leadSources: ReportDashboardLeadSource[];
  leadSourceGroups?: ReportDashboardLeadSourceGroup[];
  idPrefix?: string;
};

export function DashboardNavigation({
  platforms,
  leadSources,
  leadSourceGroups,
  idPrefix,
}: DashboardNavigationProps) {
  const overviewSectionId = getReportSectionId("visao-geral", idPrefix);
  const [activeSection, setActiveSection] = useState(overviewSectionId);

  const effectiveGroups: ReportDashboardLeadSourceGroup[] =
    leadSourceGroups && leadSourceGroups.length > 0
      ? leadSourceGroups
      : leadSources.map((source) => ({
          id: source.id,
          name: source.name,
          slug: source.slug,
          metrics: [],
        }));

  useEffect(() => {
    const sectionIds = [
      overviewSectionId,
      ...platforms.map((platform) =>
        getReportSectionId(`plataforma-${platform.slug}`, idPrefix),
      ),
      ...effectiveGroups.map((group) =>
        getReportSectionId(`origem-${group.slug}`, idPrefix),
      ),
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
  }, [effectiveGroups, idPrefix, overviewSectionId, platforms]);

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
          href={`#${overviewSectionId}`}
          className={linkClassName(overviewSectionId)}
          aria-current={activeSection === overviewSectionId ? "location" : undefined}
          onClick={() => setActiveSection(overviewSectionId)}
        >
          Visão geral
        </a>
        {platforms.map((platform) => {
          const sectionId = getReportSectionId(
            `plataforma-${platform.slug}`,
            idPrefix,
          );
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
        {effectiveGroups.map((group) => {
          const sectionId = getReportSectionId(
            `origem-${group.slug}`,
            idPrefix,
          );
          const isActive = activeSection === sectionId;

          return (
            <a
              key={group.id}
              href={`#${sectionId}`}
              className={linkClassName(sectionId, true)}
              aria-current={isActive ? "location" : undefined}
              onClick={() => setActiveSection(sectionId)}
            >
              <PlatformIcon platform={group.slug} size={20} />
              {group.name}
            </a>
          );
        })}
      </div>
    </nav>
  );
}
