import Link from "next/link";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

type ClientBreadcrumbsProps = {
  clientId?: string;
  clientName?: string;
  current?: "new" | "details" | "edit";
};

export function ClientBreadcrumbs({
  clientId,
  clientName,
  current,
}: ClientBreadcrumbsProps) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          {current ? (
            <BreadcrumbLink asChild>
              <Link href="/clientes">Clientes</Link>
            </BreadcrumbLink>
          ) : (
            <BreadcrumbPage>Clientes</BreadcrumbPage>
          )}
        </BreadcrumbItem>

        {current === "new" && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Novo cliente</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        )}

        {(current === "details" || current === "edit") && clientName && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {current === "edit" && clientId ? (
                <BreadcrumbLink asChild>
                  <Link href={`/clientes/${clientId}`}>{clientName}</Link>
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage>{clientName}</BreadcrumbPage>
              )}
            </BreadcrumbItem>
          </>
        )}

        {current === "edit" && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Editar</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
