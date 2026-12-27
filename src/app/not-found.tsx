import Link from "next/link";

import { Brand } from "@/components/shared/brand";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="max-w-md rounded-2xl bg-card p-9 text-center shadow-elevated">
        <Brand className="mb-8 justify-center" />
        <p className="text-sm font-semibold text-foreground">Erro 404</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          Página não encontrada
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          O endereço informado não existe ou foi movido.
        </p>
        <Button className="mt-6" asChild>
          <Link href="/dashboard">Voltar ao dashboard</Link>
        </Button>
      </div>
    </main>
  );
}
