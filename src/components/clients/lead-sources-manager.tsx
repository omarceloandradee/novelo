"use client";

import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  createLeadSourceAction,
  deleteLeadSourceAction,
  reorderLeadSourceAction,
  setLeadSourceStatusAction,
  updateLeadSourceAction,
} from "@/app/(dashboard)/clientes/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ClientLeadSource } from "@/types/client";

type LeadSourcesManagerProps = {
  clientId: string;
  sources: ClientLeadSource[];
};

export function LeadSourcesManager({
  clientId,
  sources,
}: LeadSourcesManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<ClientLeadSource | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  function openCreateDialog() {
    setEditingSource(null);
    setName("");
    setError(null);
    setDialogOpen(true);
  }

  function openEditDialog(source: ClientLeadSource) {
    setEditingSource(source);
    setName(source.name);
    setError(null);
    setDialogOpen(true);
  }

  function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = editingSource
        ? await updateLeadSourceAction(editingSource.id, clientId, name)
        : await createLeadSourceAction(clientId, name);

      if (!result.success) {
        setError(result.message);
        return;
      }

      setDialogOpen(false);
      router.refresh();
    });
  }

  function runAction(action: () => Promise<{ success: boolean; message?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.success) {
        setError(result.message ?? "Não foi possível concluir a operação.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="size-5 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-semibold">Indicadores adicionais</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Cadastre indicadores adicionais para os futuros relatórios deste cliente.
          </p>
        </div>
        <Button type="button" size="sm" onClick={openCreateDialog}>
          <Plus aria-hidden="true" />
          Adicionar indicador
        </Button>
      </div>

      {error && !dialogOpen && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {sources.length ? (
        <div className="space-y-1.5 rounded-2xl bg-surface-soft p-2">
          {sources.map((source, index) => (
            <div
              key={source.id}
              className="flex flex-col gap-3 rounded-xl bg-card px-4 py-3.5 transition-transform duration-200 hover:-translate-y-px hover:shadow-surface sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{source.name}</p>
                  <Badge variant="outline" className="text-xs">
                    {source.is_active ? "Ativa" : "Inativa"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Identificador: {source.slug}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <Switch
                  aria-label={`${source.is_active ? "Desativar" : "Ativar"} ${source.name}`}
                  checked={source.is_active}
                  disabled={isPending}
                  onCheckedChange={(checked) =>
                    runAction(() =>
                      setLeadSourceStatusAction(
                        source.id,
                        clientId,
                        checked,
                      ),
                    )
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Mover ${source.name} para cima`}
                  disabled={isPending || index === 0}
                  onClick={() =>
                    runAction(() =>
                      reorderLeadSourceAction(source.id, clientId, "up"),
                    )
                  }
                >
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Mover ${source.name} para baixo`}
                  disabled={isPending || index === sources.length - 1}
                  onClick={() =>
                    runAction(() =>
                      reorderLeadSourceAction(source.id, clientId, "down"),
                    )
                  }
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Editar ${source.name}`}
                  disabled={isPending}
                  onClick={() => openEditDialog(source)}
                >
                  <Pencil aria-hidden="true" />
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive"
                      aria-label={`Excluir ${source.name}`}
                      disabled={isPending}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Excluir {source.name}?</AlertDialogTitle>
                      <AlertDialogDescription>
                        O indicador será removido das configurações deste cliente.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction asChild>
                        <Button
                          variant="destructive"
                          onClick={() =>
                            runAction(() =>
                              deleteLeadSourceAction(source.id, clientId),
                            )
                          }
                        >
                          Excluir indicador
                        </Button>
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-surface-soft p-8 text-center">
          <p className="font-medium">Nenhum indicador cadastrado</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Adicione os indicadores que este cliente utiliza.
          </p>
        </div>
      )}

      {isPending && !dialogOpen && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          Atualizando origens...
        </p>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <form onSubmit={handleSave}>
            <DialogHeader>
              <DialogTitle>
                {editingSource ? "Editar indicador" : "Adicionar indicador"}
              </DialogTitle>
              <DialogDescription>
                Use um nome livre que represente este indicador para o cliente.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-5">
              <Label htmlFor="lead-source-name">Nome</Label>
              <Input
                id="lead-source-name"
                value={name}
                maxLength={80}
                autoFocus
                disabled={isPending}
                placeholder="Ex.: WhatsApp"
                onChange={(event) => setName(event.target.value)}
              />
              {error && (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {editingSource ? "Salvar" : "Adicionar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
