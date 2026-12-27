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
  lime: "bg-primary text-primary-foreground ring-chart-current-outline/70",
  dark: "bg-brand-black text-brand-lime",
  neutral: "bg-icon-neutral text-icon-neutral-foreground ring-icon-border",
  positive: "bg-positive-soft text-positive ring-positive/20",
  negative: "bg-negative-soft text-negative ring-negative/20",
} as const;

const iconSizes = {
  sm: "size-9 [&_svg]:size-4",
  default: "size-10 [&_svg]:size-[18px]",
  lg: "size-12 [&_svg]:size-5",
} as const;

export function IconBox({
  icon: Icon,
  tone = "neutral",
  size = "default",
  className,
}: {
  icon: LucideIcon;
  tone?: keyof typeof iconTones;
  size?: keyof typeof iconSizes;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-full ring-1 ring-inset ring-transparent",
        iconSizes[size],
        iconTones[tone],
        className,
      )}
    >
      <Icon aria-hidden="true" />
    </span>
  );
}

export function StatusIndicator({
  children,
  tone = "neutral",
  onDark = false,
  onBrandSurface = false,
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "brand" | "positive";
  onDark?: boolean;
  onBrandSurface?: boolean;
  className?: string;
}) {
  const dot = onBrandSurface
    ? { neutral: "bg-white/60", brand: "bg-brand-lime", positive: "bg-brand-lime" }[tone]
    : onDark
      ? { neutral: "bg-white/60", brand: "bg-brand-lime", positive: "bg-positive-on-dark" }[tone]
      : { neutral: "bg-muted-foreground", brand: "bg-primary ring-1 ring-inset ring-chart-current-outline", positive: "bg-positive-indicator" }[tone];
  const brandSurfaceText = tone === "neutral" ? "text-white/75" : "text-brand-lime";

  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap",
        onBrandSurface
          ? "gap-2.5 rounded-full bg-brand-black px-3.5 py-2 text-sm font-semibold"
          : "gap-2 text-xs font-medium",
        onBrandSurface ? brandSurfaceText : onDark ? "text-white/80" : "text-foreground",
        className,
      )}
    >
      <span
        className={cn(
          "shrink-0 rounded-full",
          onBrandSurface ? "size-2" : "size-1.5",
          dot,
        )}
        aria-hidden="true"
      />
      {children}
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
            <p className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-foreground">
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
