import type { LucideIcon } from "lucide-react";

import { AppSurface, IconBox } from "@/components/shared/product-ui";

type StructuralPlaceholderProps = {
  icon: LucideIcon;
  title: string;
  description: string;
};

export function StructuralPlaceholder({ icon, title, description }: StructuralPlaceholderProps) {
  return (
    <AppSurface className="relative flex min-h-80 items-center justify-center overflow-hidden p-8 text-center">
      <div className="relative flex max-w-md flex-col items-center">
        <IconBox icon={icon} tone="lime" size="lg" />
        <p className="font-heading mt-6 text-xs font-bold uppercase tracking-[0.08em] text-foreground">Estrutura inicial</p>
        <h2 className="font-heading mt-2 text-2xl font-semibold tracking-[-0.035em]">{title}</h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
    </AppSurface>
  );
}
