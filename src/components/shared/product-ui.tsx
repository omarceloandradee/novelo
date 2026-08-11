import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

export function AppSurface({
  className,
  ...props
}: ComponentProps<"section">) {
  return (
    <section
      className={cn("surface-panel overflow-hidden", className)}
      {...props}
    />
  );
}

export function ToolbarSurface({
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-xl bg-surface-soft p-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
      {...props}
    />
  );
}

const iconTones = {
  purple: "bg-primary-fixed text-primary dark:text-white",
  violet: "bg-primary-fixed text-primary dark:text-white",
  lilac: "bg-primary-fixed text-primary dark:text-white",
  dark: "bg-primary-container text-white",
  neutral: "bg-muted text-muted-foreground",
  positive: "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300",
  negative: "bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300",
} as const;

export function IconBox({
  icon: Icon,
  tone = "purple",
  size = "default",
  className,
}: {
  icon: LucideIcon;
  tone?: keyof typeof iconTones;
  size?: "default" | "lg";
  className?: string;
}) {
  return (
    <span
      className={cn(
        size === "lg"
          ? "grid size-12 shrink-0 place-items-center rounded-xl [&_svg]:size-5"
          : "grid size-10 shrink-0 place-items-center rounded-lg [&_svg]:size-[18px]",
        iconTones[tone],
        className,
      )}
    >
      <Icon aria-hidden="true" />
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  icon,
  id,
  className,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        {icon}
        <div>
          {eyebrow ? (
            <p className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-primary">
              {eyebrow}
            </p>
          ) : null}
          <h2 id={id} className="font-heading mt-1 text-xl font-semibold tracking-[-0.025em] text-foreground sm:text-2xl">
            {title}
          </h2>
          {description ? (
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function StatPill({
  label,
  value,
  className,
}: {
  label: string;
  value: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl bg-surface-soft px-4 py-3", className)}>
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>
    </div>
  );
}
