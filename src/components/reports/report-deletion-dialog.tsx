"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import {
  checkReportDeletionEligibilityAction,
  deleteReportPermanentlyAction,
  type DeletableReportType,
  type ReportDeletionEligibility,
} from "@/app/(dashboard)/relatorios/deletion-actions";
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

type Props = {
  recordType: DeletableReportType;
  recordId: string;
  title: string;
  description: string;
  label: string;
  successHref?: string;
};

type DialogEligibility = ReportDeletionEligibility | "checking" | "error";

function getBlockedMessage(
  eligibility: Exclude<DialogEligibility, "checking" | "error">,
  recordType: DeletableReportType,
) {
  if (eligibility === "eligible") return null;
  if (eligibility === "not_found") {
    return "Relatório não encontrado. Atualize a página e tente novamente.";
  }
  if (eligibility === "linked_to_consolidated") {
    return "Este relatório mensal está vinculado a um consolidado e não pode ser excluído. Exclua primeiro o consolidado, caso ele nunca tenha sido publicado.";
  }
  if (eligibility === "legacy_unknown") {
    return "Não foi possível determinar com segurança o histórico de publicação deste relatório. A exclusão está bloqueada para preservar o histórico.";
  }
  if (eligibility === "ever_published" || eligibility === "published") {
    return recordType === "monthly"
      ? "Este relatório já foi publicado e não pode ser excluído, mesmo após despublicação."
      : "Este consolidado já foi publicado e não pode ser excluído, mesmo após despublicação.";
  }
  return "O estado atual deste relatório não permite sua exclusão.";
}

export function ReportDeletionDialog({
  recordType,
  recordId,
  title,
  description,
  label,
  successHref,
}: Props) {
  const router = useRouter();
  const requestId = useRef(0);
  const [open, setOpen] = useState(false);
  const [eligibility, setEligibility] = useState<DialogEligibility>("checking");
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

    void checkReportDeletionEligibilityAction(recordType, recordId).then((result) => {
      if (requestId.current !== currentRequest) return;
      if (result.success) {
        setEligibility(result.data?.eligibility ?? "error");
      } else {
        setEligibility("error");
        setError(result.message);
      }
    });
  }

  function handleDelete() {
    if (confirmation !== "EXCLUIR" || eligibility !== "eligible") return;
    setError(null);

    startTransition(async () => {
      const result = await deleteReportPermanentlyAction(
        recordType,
        recordId,
        confirmation,
      );
      if (!result.success) {
        setError(result.message);
        return;
      }

      setOpen(false);
      if (successHref) router.push(successHref);
      router.refresh();
    });
  }

  const canConfirm = eligibility === "eligible" && confirmation === "EXCLUIR";
  const blockedMessage =
    eligibility !== "checking" && eligibility !== "error"
      ? getBlockedMessage(eligibility, recordType)
      : null;

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <ActionButton
          type="button"
          tone="destructive"
          aria-label={label}
          title={label}
        >
          <Trash2 aria-hidden="true" />
        </ActionButton>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir relatório?</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="block font-medium text-foreground">{title}</span>
            <span className="mt-2 block">{description}</span>
            <span className="mt-2 block">
              Esta exclusão é permanente e não poderá ser desfeita.
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>

        {eligibility === "checking" ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            Verificando se o relatório pode ser excluído…
          </p>
        ) : null}
        {blockedMessage ? (
          <p className="text-sm text-destructive" role="alert">
            {blockedMessage}
          </p>
        ) : null}
        {eligibility === "error" ? (
          <p className="text-sm text-destructive" role="alert">
            {error ?? "Não foi possível verificar se o relatório pode ser excluído."}
          </p>
        ) : null}
        {eligibility === "eligible" ? (
          <div className="space-y-2">
            <label
              htmlFor={"confirm-report-delete-" + recordId}
              className="text-sm font-medium"
            >
              Digite <span className="font-bold">EXCLUIR</span> para confirmar.
            </label>
            <Input
              id={"confirm-report-delete-" + recordId}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              aria-invalid={confirmation.length > 0 && confirmation !== "EXCLUIR"}
              disabled={isPending}
            />
          </div>
        ) : null}
        {error && eligibility !== "error" ? (
          <p className="text-sm text-destructive" role="alert">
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
              {isPending ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 aria-hidden="true" />
              )}
              Excluir relatório
            </Button>
          ) : null}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
