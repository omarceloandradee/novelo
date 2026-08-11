"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { archiveClientAction } from "@/app/(dashboard)/clientes/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type DeleteClientDialogProps = {
  clientId: string;
  clientName: string;
  redirectAfterDelete?: boolean;
  iconOnly?: boolean;
};

export function DeleteClientDialog({
  clientId,
  clientName,
  redirectAfterDelete = false,
  iconOnly = false,
}: DeleteClientDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleArchive() {
    setError(null);
    startTransition(async () => {
      const result = await archiveClientAction(clientId);
      if (!result.success) {
        setError(result.message);
        return;
      }

      setOpen(false);
      if (redirectAfterDelete) {
        router.push("/clientes?status=archived");
      } else {
        router.refresh();
      }
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size={iconOnly ? "icon-sm" : "sm"}
          className="text-destructive"
          aria-label={iconOnly ? `Arquivar ${clientName}` : undefined}
        >
          <Trash2 aria-hidden="true" />
          {!iconOnly ? "Arquivar" : null}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Arquivar {clientName}?</AlertDialogTitle>
          <AlertDialogDescription>
            O cliente sairá da carteira ativa, mas seus relatórios e histórico
            permanecerão preservados.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancelar</AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={handleArchive}
            >
              {isPending && (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              )}
              Arquivar cliente
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
