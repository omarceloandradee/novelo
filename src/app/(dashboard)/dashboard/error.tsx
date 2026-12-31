"use client";

import { AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function DashboardError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <section
      role="alert"
      className="mx-auto flex min-h-64 max-w-xl flex-col items-center justify-center rounded-3xl border border-border bg-card p-8 text-center"
    >
      <span className="mb-4 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertCircle className="size-5" aria-hidden="true" />
      </span>
      <h1 className="font-heading text-xl font-semibold text-foreground">
        Não foi possível carregar os indicadores
      </h1>
      <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
        Ocorreu um erro ao consultar o período selecionado. Tente novamente.
      </p>
      <Button type="button" onClick={retry} className="mt-6">
        Tentar novamente
      </Button>
    </section>
  );
}
