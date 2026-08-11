import type { Metadata } from "next";

import { ClientBreadcrumbs } from "@/components/clients/client-breadcrumbs";
import { ClientForm } from "@/components/clients/client-form";
import { PageHeader } from "@/components/shared/page-header";
import { getPlatforms } from "@/lib/data/clients";

export const metadata: Metadata = {
  title: "Novo cliente",
};

export default async function NewClientPage() {
  const platforms = await getPlatforms();

  return (
    <div className="mx-auto max-w-[1120px] space-y-7">
      <ClientBreadcrumbs current="new" />
      <PageHeader
        title="Novo cliente"
        description="Cadastre os dados básicos e selecione as plataformas utilizadas."
      />
      <ClientForm platforms={platforms} />
    </div>
  );
}
