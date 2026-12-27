"use client";

import { LoaderCircle, RefreshCw } from "lucide-react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { retryPendingClientLogoCleanupAction } from "@/app/(dashboard)/clientes/actions";
import { Button } from "@/components/ui/button";

type ClientLogoCleanupNoticeProps = {
  pendingCount: number;
  lookupFailed: boolean;
};

export function ClientLogoCleanupNotice({
  pendingCount,
  lookupFailed,
}: ClientLogoCleanupNoticeProps) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!lookupFailed && pendingCount === 0) return null;

  function retry() {
    setMessage(null);
    startTransition(async () => {
      const result = await retryPendingClientLogoCleanupAction();
      if (!result.success) {
        setMessage(result.message);
        return;
      }
      setMessage(
        result.pending === 0
          ? "A limpeza pendente foi concluída."
          : `Ainda há ${result.pending} arquivo(s) aguardando limpeza.`,
      );
      router.refresh();
    });
  }

  return (
    <section
      className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
      role={lookupFailed ? "alert" : "status"}
      aria-live="polite"
    >
      <p className="text-muted-foreground">
        {lookupFailed
          ? "Não foi possível consultar a limpeza de arquivos pendente."
          : `A exclusão do cliente foi concluída, mas ${pendingCount === 1 ? "um arquivo aguarda" : `${pendingCount} arquivos aguardam`} limpeza no Storage.`}
        {message ? <span className="ml-2 text-foreground">{message}</span> : null}
      </p>
      <Button type="button" variant="outline" size="sm" onClick={retry} disabled={isPending}>
        {isPending ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <RefreshCw aria-hidden="true" />
        )}
        Tentar limpeza novamente
      </Button>
    </section>
  );
}
