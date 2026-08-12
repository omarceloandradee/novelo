"use client";

import {
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  UsersRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  createLeadSourceAction,
  createLeadSourceMetricAction,
  deleteLeadSourceAction,
  deleteLeadSourceMetricAction,
  setLeadSourceMetricStatusAction,
  setLeadSourceStatusAction,
  updateLeadSourceAction,
  updateLeadSourceMetricAction,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  comparisonModeLabels,
  comparisonModes,
  metricValueTypeLabels,
  metricValueTypes,
  performanceDirectionLabels,
  performanceDirections,
} from "@/constants/metrics";
import type {
  ClientLeadSourceMetric,
  ClientLeadSourceWithMetrics,
} from "@/types/client";
import type { MetricFormValues } from "@/types/metric";

const defaultMetricValues: MetricFormValues = {
  name: "",
  valueType: "integer",
  performanceDirection: "higher_is_better",
  comparisonMode: "percentage",
  decimalPlaces: 0,
};

type LeadSourcesManagerProps = {
  clientId: string;
  sources: ClientLeadSourceWithMetrics[];
};

export function LeadSourcesManager({
  clientId,
  sources,
}: LeadSourcesManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Group modal state (Create / Edit Group)
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ClientLeadSourceWithMetrics | null>(null);
  const [groupName, setGroupName] = useState("");

  // Metric modal state (Create / Edit Metric inside Group)
  const [metricDialogOpen, setMetricDialogOpen] = useState(false);
  const [targetGroup, setTargetGroup] = useState<ClientLeadSourceWithMetrics | null>(null);
  const [editingMetric, setEditingMetric] = useState<ClientLeadSourceMetric | null>(null);
  const [metricValues, setMetricValues] = useState<MetricFormValues>(defaultMetricValues);

  function openCreateGroupDialog() {
    setEditingGroup(null);
    setGroupName("");
    setError(null);
    setGroupDialogOpen(true);
  }

  function openEditGroupDialog(group: ClientLeadSourceWithMetrics) {
    setEditingGroup(group);
    setGroupName(group.name);
    setError(null);
    setGroupDialogOpen(true);
  }

  function handleSaveGroup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = editingGroup
        ? await updateLeadSourceAction(editingGroup.id, clientId, { name: groupName })
        : await createLeadSourceAction(clientId, { name: groupName });

      if (!result.success) {
        setError(result.message);
        return;
      }

      setGroupDialogOpen(false);
      router.refresh();
    });
  }

  function openCreateMetricDialog(group: ClientLeadSourceWithMetrics) {
    setTargetGroup(group);
    setEditingMetric(null);
    setMetricValues(defaultMetricValues);
    setError(null);
    setMetricDialogOpen(true);
  }

  function openEditMetricDialog(
    group: ClientLeadSourceWithMetrics,
    metric: ClientLeadSourceMetric,
  ) {
    setTargetGroup(group);
    setEditingMetric(metric);
    setMetricValues({
      name: metric.name,
      valueType: metric.value_type ?? "integer",
      performanceDirection: metric.performance_direction ?? "higher_is_better",
      comparisonMode: metric.comparison_mode ?? "percentage",
      decimalPlaces: metric.decimal_places ?? 0,
    });
    setError(null);
    setMetricDialogOpen(true);
  }

  function handleSaveMetric(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!targetGroup) return;
    setError(null);
    startTransition(async () => {
      const result = editingMetric
        ? await updateLeadSourceMetricAction(
            editingMetric.id,
            clientId,
            targetGroup.id,
            metricValues,
          )
        : await createLeadSourceMetricAction(
            targetGroup.id,
            clientId,
            metricValues,
          );

      if (!result.success) {
        setError(result.message);
        return;
      }

      setMetricDialogOpen(false);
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
            <UsersRound className="size-5 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-semibold">Origens de Leads</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Cadastre origens e suas métricas para acompanhamento nos relatórios deste cliente.
          </p>
        </div>
        <Button type="button" size="sm" onClick={openCreateGroupDialog}>
          <Plus aria-hidden="true" />
          Adicionar origem
        </Button>
      </div>

      {error && !groupDialogOpen && !metricDialogOpen && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {sources.length ? (
        <div className="space-y-4">
          {sources.map((group) => {
            return (
              <article
                key={group.id}
                className="rounded-2xl bg-surface-soft p-4 ring-1 ring-border/50"
              >
                {/* Group Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/40">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-base font-semibold">{group.name}</h3>
                    <Badge variant="secondary" className="text-xs">
                      {group.metrics.length}{" "}
                      {group.metrics.length === 1 ? "métrica" : "métricas"}
                    </Badge>
                    <Badge
                      variant={group.is_active ? "outline" : "destructive"}
                      className="text-xs"
                    >
                      {group.is_active ? "Ativa" : "Inativa"}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    <Switch
                      aria-label={`${group.is_active ? "Desativar" : "Ativar"} ${group.name}`}
                      checked={group.is_active}
                      disabled={isPending}
                      onCheckedChange={(checked) =>
                        runAction(() =>
                          setLeadSourceStatusAction(group.id, clientId, checked),
                        )
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Editar ${group.name}`}
                      disabled={isPending}
                      onClick={() => openEditGroupDialog(group)}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive"
                          aria-label={`Excluir ${group.name}`}
                          disabled={isPending}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Excluir a origem {group.name}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            A origem e suas métricas serão removidas das configurações deste cliente.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction asChild>
                            <Button
                              variant="destructive"
                              onClick={() =>
                                runAction(() =>
                                  deleteLeadSourceAction(group.id, clientId),
                                )
                              }
                            >
                              Excluir origem
                            </Button>
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openCreateMetricDialog(group)}
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      Adicionar métrica
                    </Button>
                  </div>
                </div>

                {/* Metrics List inside Group */}
                {group.metrics.length ? (
                  <div className="mt-3 space-y-2">
                    {group.metrics.map((metric) => {
                      const valueType = metric.value_type ?? "integer";
                      const direction = metric.performance_direction ?? "higher_is_better";
                      const comparison = metric.comparison_mode ?? "percentage";
                      const decimals = metric.decimal_places ?? 0;

                      return (
                        <div
                          key={metric.id}
                          className="flex flex-col gap-2 rounded-xl bg-card p-3 shadow-xs sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-sm">{metric.name}</p>
                              {!metric.is_active && (
                                <Badge variant="destructive" className="text-[10px]">
                                  Inativa
                                </Badge>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {metricValueTypeLabels[valueType]} ·{" "}
                              {performanceDirectionLabels[direction]} ·{" "}
                              {comparisonModeLabels[comparison]} ·{" "}
                              {decimals} casas
                            </p>
                          </div>

                          <div className="flex items-center gap-1">
                            <Switch
                              aria-label={`${metric.is_active ? "Desativar" : "Ativar"} ${metric.name}`}
                              checked={metric.is_active}
                              disabled={isPending}
                              onCheckedChange={(checked) =>
                                runAction(() =>
                                  setLeadSourceMetricStatusAction(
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
                              aria-label={`Editar ${metric.name}`}
                              disabled={isPending}
                              onClick={() => openEditMetricDialog(group, metric)}
                            >
                              <Pencil className="size-3.5" aria-hidden="true" />
                            </Button>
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
                                  <Trash2 className="size-3.5" aria-hidden="true" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>
                                    Excluir a métrica {metric.name}?
                                  </AlertDialogTitle>
                                  <AlertDialogDescription>
                                    A métrica será removida da origem {group.name}.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction asChild>
                                    <Button
                                      variant="destructive"
                                      onClick={() =>
                                        runAction(() =>
                                          deleteLeadSourceMetricAction(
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
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-muted-foreground italic">
                    Nenhuma métrica cadastrada nesta origem. Clique em &quot;+ Adicionar métrica&quot; para incluir indicadores.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-surface-soft p-8 text-center">
          <p className="font-medium">Nenhuma origem cadastrada</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Adicione origens (ex: Kommo, WhatsApp) para organizar suas métricas de leads.
          </p>
        </div>
      )}

      {isPending && !groupDialogOpen && !metricDialogOpen && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          Atualizando origens...
        </p>
      )}

      {/* Group Create/Edit Dialog */}
      <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSaveGroup}>
            <DialogHeader>
              <DialogTitle>
                {editingGroup ? "Editar origem" : "Adicionar origem"}
              </DialogTitle>
              <DialogDescription>
                Informe o nome do grupo de origem de leads.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="group-name">Nome da origem</Label>
                <Input
                  id="group-name"
                  value={groupName}
                  maxLength={80}
                  required
                  autoFocus
                  disabled={isPending}
                  placeholder="Ex.: Kommo, WhatsApp, Formulário"
                  onChange={(event) => setGroupName(event.target.value)}
                />
              </div>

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
                onClick={() => setGroupDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {editingGroup ? "Salvar alterações" : "Adicionar origem"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Metric Create/Edit Dialog */}
      <Dialog open={metricDialogOpen} onOpenChange={setMetricDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleSaveMetric}>
            <DialogHeader>
              <DialogTitle>
                {editingMetric ? "Editar métrica" : "Adicionar métrica"}
              </DialogTitle>
              <DialogDescription>
                {targetGroup
                  ? `Configuração da métrica para a origem ${targetGroup.name}.`
                  : "Configuração da métrica."}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="metric-name">Nome da métrica</Label>
                <Input
                  id="metric-name"
                  value={metricValues.name}
                  maxLength={80}
                  required
                  autoFocus
                  disabled={isPending}
                  placeholder="Ex.: Leads qualificados"
                  onChange={(event) =>
                    setMetricValues((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="metric-value-type">Tipo de valor</Label>
                <Select
                  value={metricValues.valueType}
                  disabled={isPending}
                  onValueChange={(value: MetricFormValues["valueType"]) =>
                    setMetricValues((current) => ({ ...current, valueType: value }))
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
                <Label htmlFor="metric-decimal-places">Casas decimais</Label>
                <Input
                  id="metric-decimal-places"
                  type="number"
                  min={0}
                  max={6}
                  step={1}
                  value={metricValues.decimalPlaces}
                  disabled={isPending}
                  onChange={(event) =>
                    setMetricValues((current) => ({
                      ...current,
                      decimalPlaces: Number(event.target.value),
                    }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="metric-direction">Direção de performance</Label>
                <Select
                  value={metricValues.performanceDirection}
                  disabled={isPending}
                  onValueChange={(
                    value: MetricFormValues["performanceDirection"],
                  ) =>
                    setMetricValues((current) => ({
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
                  value={metricValues.comparisonMode}
                  disabled={isPending}
                  onValueChange={(value: MetricFormValues["comparisonMode"]) =>
                    setMetricValues((current) => ({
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

              {error && (
                <p className="text-sm text-destructive sm:col-span-2" role="alert">
                  {error}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setMetricDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {editingMetric ? "Salvar alterações" : "Adicionar métrica"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
