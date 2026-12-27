import { ArrowLeft, Eye } from "lucide-react";
import Link from "next/link";
import { IconBox, ToolbarSurface } from "@/components/shared/product-ui";
import { Button } from "@/components/ui/button";

export function ReportPreviewToolbar({ title, description, href, backLabel }: {
  title: string;
  description?: string;
  href: string;
  backLabel: string;
}) {
  return (
    <ToolbarSurface className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <IconBox icon={Eye} tone="lime" />
        <div>
          <p className="font-semibold">{title}</p>
          {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      <Button variant="outline" asChild>
        <Link href={href}><ArrowLeft aria-hidden="true" />{backLabel}</Link>
      </Button>
    </ToolbarSurface>
  );
}
