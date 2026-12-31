import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ActionButtonProps = Omit<ComponentProps<typeof Button>, "variant"> & {
  tone?: "neutral" | "destructive";
};

export function ActionButton({
  className,
  size = "icon-sm",
  tone = "neutral",
  ...props
}: ActionButtonProps) {
  const toneClassName =
    tone === "destructive"
      ? "text-destructive hover:bg-destructive/10 hover:text-destructive focus-visible:text-destructive"
      : "text-muted-foreground hover:text-foreground";

  return (
    <Button
      variant="ghost"
      size={size}
      className={cn("rounded-[min(var(--radius-md),12px)]", toneClassName, className)}
      {...props}
    />
  );
}
