import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type PageHeaderProps = {
  title: string;
  description: string;
  eyebrow?: string;
  action?: ReactNode;
  className?: string;
  titleClassName?: string;
};

export function PageHeader({
  title,
  description,
  eyebrow,
  action,
  className,
  titleClassName,
}: PageHeaderProps) {
  return (
    <header className={cn("flex flex-col gap-5 md:flex-row md:items-end md:justify-between", className)}>
      <div className="space-y-2">
        {eyebrow ? (
          <p className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-foreground">
            {eyebrow}
          </p>
        ) : null}
        <h1 className={cn("font-heading text-4xl font-bold tracking-[-0.04em] text-foreground sm:text-5xl sm:leading-[1.05]", titleClassName)}>
          {title}
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          {description}
        </p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
