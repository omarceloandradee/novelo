"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import {
  checkClientDeletionEligibilityAction,
  deleteClientAction,
  type ClientDeletionEligibilityResult,
} from "@/app/(dashboard)/clientes/actions";
import { ActionButton } from "@/components/shared/action-button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Eligibility = "checking" | "eligible" | "has_reports" | "not_found" | "error";

const blockedMessage =
  "Este cliente possui relatórios associados e não pode ser excluído. Você pode inativá-lo pelo formulário de edição.";

type PermanentDeleteClientDialogProps = {
  clientId: string;
  clientName: string;
};

function eligibilityFromResult(result: ClientDeletionEligibilityResult): Eligibility {
  return result.success ? result.status : "error";
}

export function PermanentDeleteClientDialog({
  clientId,
  clientName,
}: PermanentDeleteClientDialogProps) {
  const router = useRouter();
  const requestId = useRef(0);
  const [open, setOpen] = useState(false);
  const [eligibility, setEligibility] = useState<Eligibility>("checking");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    requestId.current += 1;
    if (!nextOpen) return;

    const currentRequest = requestId.current;
    setEligibility("checking");
    setConfirmation("");
    setError(null);

    void checkClientDeletionEligibilityAction(clientId).then((result) => {
      if (requestId.current === currentRequest) {
        setEligibility(eligibilityFromResult(result));
        if (!result.success) setError(result.message);
      }
    });
  }

  function handleDelete() {
    if (confirmation !== "EXCLUIR" || eligibility !== "eligible") return;
    setError(null);

    startTransition(async () => {
      const result = await deleteClientAction(clientId, confirmation);
      if (result.outcome === "blocked") {
        setEligibility("has_reports");
        setConfirmation("");
        return;
      }
      if (result.outcome === "error") {
        setError(result.message);
        return;
      }

      setOpen(false);
      router.push(
        result.cleanupPending
          ? "/clientes?status=deleted&storage=retry"
          : "/clientes?status=deleted",
      );
    });
  }

  const canConfirm = eligibility === "eligible" && confirmation === "EXCLUIR";

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <ActionButton
          type="button"
          tone="destructive"
          aria-label={`Excluir ${clientName}`}
          title="Excluir cliente"
        >
          <Trash2 aria-hidden="true" />
        </ActionButton>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="block font-medium text-foreground">{clientName}</span>
            <span className="mt-2 block">
              A exclusão é permanente. As configurações associadas a este cliente
              serão removidas.
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>

        {eligibility === "checking" ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            Verificando se o cliente pode ser excluído…
          </p>
        ) : null}
        {eligibility === "has_reports" ? (
          <p className="text-sm text-destructive" role="alert">
            {blockedMessage}
          </p>
        ) : null}
        {eligibility === "not_found" ? (
          <p className="text-sm text-destructive" role="alert">
            Cliente não encontrado. Atualize a carteira e tente novamente.
          </p>
        ) : null}
        {eligibility === "error" ? (
          <p className="text-sm text-destructive" role="alert">
            {error ?? "Não foi possível verificar se este cliente pode ser excluído."}
          </p>
        ) : null}
        {eligibility === "eligible" ? (
          <div className="space-y-2">
            <label htmlFor={`confirm-delete-${clientId}`} className="text-sm font-medium">
              Digite <span className="font-bold">EXCLUIR</span> para confirmar.
            </label>
            <Input
              id={`confirm-delete-${clientId}`}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              aria-invalid={confirmation.length > 0 && confirmation !== "EXCLUIR"}
              aria-describedby={error ? `delete-client-error-${clientId}` : undefined}
              disabled={isPending}
            />
          </div>
        ) : null}
        {error && eligibility !== "error" ? (
          <p id={`delete-client-error-${clientId}`} className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancelar</AlertDialogCancel>
          {eligibility === "eligible" ? (
            <Button
              type="button"
              variant="destructive"
              disabled={!canConfirm || isPending}
              onClick={handleDelete}
            >
              {isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
              Excluir cliente
            </Button>
          ) : null}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
