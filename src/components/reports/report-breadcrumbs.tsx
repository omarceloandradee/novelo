import Link from "next/link";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

type ReportBreadcrumbsProps = {
  current?: "new" | "details" | "preview";
  periodLabel?: string;
  reportId?: string;
};

export function ReportBreadcrumbs({
  current,
  periodLabel,
  reportId,
}: ReportBreadcrumbsProps) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          {current ? (
            <BreadcrumbLink asChild>
              <Link href="/relatorios">Relatórios</Link>
            </BreadcrumbLink>
          ) : (
            <BreadcrumbPage>Relatórios</BreadcrumbPage>
          )}
        </BreadcrumbItem>
        {current ? (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {current === "preview" && reportId ? (
                <BreadcrumbLink asChild>
                  <Link href={`/relatorios/${reportId}`}>{periodLabel}</Link>
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage>
                  {current === "new" ? "Novo relatório" : periodLabel}
                </BreadcrumbPage>
              )}
            </BreadcrumbItem>
            {current === "preview" ? (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Visualização</BreadcrumbPage>
                </BreadcrumbItem>
              </>
            ) : null}
          </>
        ) : null}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
