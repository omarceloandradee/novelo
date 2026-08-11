"use client";

import {
  ArrowDown,
  ArrowUp,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  createClientMetricAction,
  deleteClientMetricAction,
  reorderClientMetricAction,
  setClientMetricStatusAction,
  updateClientMetricAction,
} from "@/app/(dashboard)/clientes/metric-actions";
import { PlatformIcon } from "@/components/shared/platform-icon";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  comparisonModeLabels,
  comparisonModes,
  metricValueTypeLabels,
  metricValueTypes,
  performanceDirectionLabels,
  performanceDirections,
} from "@/constants/metrics";
import type {
  ClientMetric,
  ClientMetricGroup,
  MetricFormValues,
} from "@/types/metric";

const defaultValues: MetricFormValues = {
  name: "",
  valueType: "integer",
  performanceDirection: "higher_is_better",
  comparisonMode: "percentage",
  decimalPlaces: 0,
};

type ClientMetricsManagerProps = {
  clientId: string;
  groups: ClientMetricGroup[];
};

export function ClientMetricsManager({
  clientId,
  groups,
}: ClientMetricsManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeGroup, setActiveGroup] = useState<ClientMetricGroup | null>(null);
  const [editingMetric, setEditingMetric] = useState<ClientMetric | null>(null);
  const [values, setValues] = useState<MetricFormValues>(defaultValues);
  const [error, setError] = useState<string | null>(null);

  function openCreateDialog(group: ClientMetricGroup) {
    setActiveGroup(group);
    setEditingMetric(null);
    setValues(defaultValues);
    setError(null);
    setDialogOpen(true);
  }

  function openEditDialog(group: ClientMetricGroup, metric: ClientMetric) {
    setActiveGroup(group);
    setEditingMetric(metric);
    setValues({
      name: metric.name,
      valueType: metric.value_type,
      performanceDirection: metric.performance_direction,
      comparisonMode: metric.comparison_mode,
      decimalPlaces: metric.decimal_places,
    });
    setError(null);
    setDialogOpen(true);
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

  function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeGroup) return;

    setError(null);
    startTransition(async () => {
      const result = editingMetric
        ? await updateClientMetricAction(editingMetric.id, clientId, values)
        : await createClientMetricAction(
            clientId,
            activeGroup.clientPlatformId,
            values,
          );

      if (!result.success) {
        setError(result.message);
        return;
      }

      setDialogOpen(false);
      router.refresh();
    });
  }

  return (
    <section className="space-y-5" aria-labelledby="client-metrics-title">
      <div>
        <h2 id="client-metrics-title" className="text-lg font-semibold">
          Métricas dos Relatórios
        </h2>
        <p className="text-sm text-muted-foreground">
          Configure as métricas usadas nos próximos relatórios, sem alterar o
          catálogo global.
        </p>
      </div>

      {error && !dialogOpen ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {groups.length ? (
        <div className="space-y-4">
          {groups.map((group) => (
            <div
              key={group.clientPlatformId}
              id={`metricas-${group.platform.slug}`}
              className="scroll-mt-6 overflow-hidden rounded-2xl bg-surface-soft p-2"
            >
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-card shadow-surface">
                    <PlatformIcon platform={group.platform.slug} size={24} />
                  </span>
                  <div>
                    <h3 className="font-semibold">{group.platform.name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {group.metrics.length}{" "}
                      {group.metrics.length === 1 ? "métrica" : "métricas"}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openCreateDialog(group)}
                >
                  <Plus aria-hidden="true" />
                  Métrica personalizada
                </Button>
              </div>

              {group.metrics.length ? (
                <div className="space-y-1.5">
                  {group.metrics.map((metric, index) => (
                    <div
                      key={metric.id}
                      className="flex flex-col gap-3 rounded-xl bg-card px-4 py-3.5 transition-transform duration-200 hover:-translate-y-px hover:shadow-surface lg:flex-row lg:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{metric.name}</p>
                          <Badge variant="outline" className="text-xs">
                            {metric.metric_template_id ? "Catálogo" : "Personalizada"}
                          </Badge>
                          {!metric.is_active ? (
                            <Badge variant="secondary" className="text-xs">
                              Inativa
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {metricValueTypeLabels[metric.value_type]} ·{" "}
                          {performanceDirectionLabels[metric.performance_direction]} ·{" "}
                          {comparisonModeLabels[metric.comparison_mode]} ·{" "}
                          {metric.decimal_places} casas
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <Switch
                          aria-label={`${metric.is_active ? "Desativar" : "Ativar"} ${metric.name}`}
                          checked={metric.is_active}
                          disabled={isPending}
                          onCheckedChange={(checked) =>
                            runAction(() =>
                              setClientMetricStatusAction(
                                metric.id,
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
                          aria-label={`Mover ${metric.name} para cima`}
                          disabled={isPending || index === 0}
                          onClick={() =>
                            runAction(() =>
                              reorderClientMetricAction(
                                metric.id,
                                clientId,
                                group.clientPlatformId,
                                "up",
                              ),
                            )
                          }
                        >
                          <ArrowUp aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Mover ${metric.name} para baixo`}
                          disabled={isPending || index === group.metrics.length - 1}
                          onClick={() =>
                            runAction(() =>
                              reorderClientMetricAction(
                                metric.id,
                                clientId,
                                group.clientPlatformId,
                                "down",
                              ),
                            )
                          }
                        >
                          <ArrowDown aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Editar ${metric.name}`}
                          disabled={isPending}
                          onClick={() => openEditDialog(group, metric)}
                        >
                          <Pencil aria-hidden="true" />
                        </Button>

                        {!metric.metric_template_id ? (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive"
                                aria-label={`Excluir ${metric.name}`}
                                disabled={isPending}
                              >
                                <Trash2 aria-hidden="true" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>
                                  Excluir {metric.name}?
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  A métrica personalizada será removida da configuração
                                  deste cliente. Relatórios já criados não serão alterados.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction asChild>
                                  <Button
                                    variant="destructive"
                                    onClick={() =>
                                      runAction(() =>
                                        deleteClientMetricAction(
                                          metric.id,
                                          clientId,
                                        ),
                                      )
                                    }
                                  >
                                    Excluir métrica
                                  </Button>
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="p-5 text-sm text-muted-foreground">
                  Nenhuma métrica configurada para esta plataforma.
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-surface-soft p-8 text-center">
          <p className="font-medium">Nenhuma plataforma configurada</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Adicione plataformas ao cliente para configurar suas métricas.
          </p>
        </div>
      )}

      {isPending && !dialogOpen ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          Atualizando métricas...
        </p>
      ) : null}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleSave}>
            <DialogHeader>
              <DialogTitle>
                {editingMetric ? "Editar métrica" : "Adicionar métrica personalizada"}
              </DialogTitle>
              <DialogDescription>
                {activeGroup?.platform.name}. A alteração vale somente para este
                cliente e para relatórios criados depois dela.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-5 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="metric-name">Nome</Label>
                <Input
                  id="metric-name"
                  value={values.name}
                  maxLength={100}
                  required
                  autoFocus
                  disabled={isPending}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="metric-value-type">Tipo de valor</Label>
                <Select
                  value={values.valueType}
                  disabled={isPending}
                  onValueChange={(value: MetricFormValues["valueType"]) =>
                    setValues((current) => ({ ...current, valueType: value }))
                  }
                >
                  <SelectTrigger id="metric-value-type" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {metricValueTypes.map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="decimal-places">Casas decimais</Label>
                <Input
                  id="decimal-places"
                  type="number"
                  min={0}
                  max={6}
                  step={1}
                  value={values.decimalPlaces}
                  disabled={isPending}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      decimalPlaces: Number(event.target.value),
                    }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="metric-direction">Direção de performance</Label>
                <Select
                  value={values.performanceDirection}
                  disabled={isPending}
                  onValueChange={(
                    value: MetricFormValues["performanceDirection"],
                  ) =>
                    setValues((current) => ({
                      ...current,
                      performanceDirection: value,
                    }))
                  }
                >
                  <SelectTrigger id="metric-direction" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {performanceDirections.map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="metric-comparison">Modo de comparação</Label>
                <Select
                  value={values.comparisonMode}
                  disabled={isPending}
                  onValueChange={(value: MetricFormValues["comparisonMode"]) =>
                    setValues((current) => ({
                      ...current,
                      comparisonMode: value,
                    }))
                  }
                >
                  <SelectTrigger id="metric-comparison" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {comparisonModes.map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {error ? (
                <p className="text-sm text-destructive sm:col-span-2" role="alert">
                  {error}
                </p>
              ) : null}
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
                {isPending ? (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                ) : null}
                {editingMetric ? "Salvar alterações" : "Adicionar métrica"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
