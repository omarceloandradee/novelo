"use client";

import { useEffect, useRef, useState } from "react";
import { PlatformIcon } from "@/components/shared/platform-icon";
import { cn } from "@/lib/utils";

export type ReportSectionLink = { id: string; label: string; icon?: string };

export function ReportSectionNavigation({ links, label }: { links: ReportSectionLink[]; label: string }) {
  const navRef = useRef<HTMLElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState(links[0]?.id);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const targets = links.flatMap(({ id }) => {
      const node = document.getElementById(id);
      return node ? [node] : [];
    });
    let frame = 0;
    const update = () => {
      frame = 0;
      const readingLine = nav.getBoundingClientRect().bottom + 24;
      const bottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const current = bottom ? targets.at(-1) : targets.findLast((target) => target.getBoundingClientRect().top <= readingLine);
      setActiveId(current?.id ?? links[0]?.id);
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    const resize = new ResizeObserver(schedule);
    resize.observe(nav);
    targets.forEach((target) => resize.observe(target));
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("hashchange", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("hashchange", schedule);
    };
  }, [links]);

  useEffect(() => {
    const strip = stripRef.current;
    const active = strip?.querySelector('[aria-current="location"]');
    if (!strip || !active) return;
    const { left, right } = active.getBoundingClientRect();
    const viewport = strip.getBoundingClientRect();
    if (left < viewport.left + 4) strip.scrollLeft += left - viewport.left - 4;
    else if (right > viewport.right - 4) strip.scrollLeft += right - viewport.right + 4;
  }, [activeId]);

  return (
    <nav ref={navRef} className="report-navigation sticky z-20 mx-auto w-fit max-w-full rounded-full border border-border bg-card p-1 shadow-surface" aria-label={label}>
      <div ref={stripRef} className="flex gap-1 overflow-x-auto rounded-full p-1 [scrollbar-width:none]">
        {links.map(({ id, label, icon }) => (
          <a key={id} href={"#" + id} aria-current={activeId === id ? "location" : undefined}
            className={cn("inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
              activeId === id ? "bg-primary font-semibold text-primary-foreground" : "font-medium text-muted-foreground hover:bg-accent hover:text-foreground")}>
            {icon ? <PlatformIcon platform={icon} size={18} /> : null}{label}
          </a>
        ))}
      </div>
    </nav>
  );
}
