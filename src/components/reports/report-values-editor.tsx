"use client";

import {
  CheckCircle2,
  LoaderCircle,
  RotateCcw,
  Save,
  TriangleAlert,
  UsersRound,
} from "lucide-react";
import { useMemo, useState } from "react";

import { reopenReportAction, saveReportValuesAction } from "@/app/(dashboard)/relatorios/actions";
import { ComparisonIndicator } from "@/components/reports/comparison-indicator";
import { ReportStatusBadge } from "@/components/reports/report-status";
import { PlatformIcon } from "@/components/shared/platform-icon";
import { IconBox } from "@/components/shared/product-ui";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { calculateComparison } from "@/lib/reports/comparison";
import {
  formatComparisonValue,
  formatEditableMetricValue,
  formatMetricValue,
  parseBrazilianNumber,
} from "@/lib/reports/value-format";
import type {
  ReportLeadSource,
  ReportPlatformSnapshot,
  ReportStatus,
} from "@/types/report";

type ReportValuesEditorProps = {
  reportId: string;
  initialStatus: ReportStatus;
  platforms: ReportPlatformSnapshot[];
  leadSources: ReportLeadSource[];
  previousPeriodLabel: string;
  previousReportExists: boolean;
  previousMetricValues: Record<string, number | null>;
  previousLeadSourceValues: Record<string, number | null>;
};

type ParsedPayload = {
  metrics: { id: string; value: number | null }[];
  leadSources: { id: string; value: number | null }[];
};

function getInitialMetricInputs(platforms: ReportPlatformSnapshot[]) {
  return Object.fromEntries(
    platforms.flatMap((platform) =>
      platform.metrics.map((metric) => [
        metric.id,
        formatEditableMetricValue(
          metric.value,
          metric.value_type,
          metric.decimal_places,
        ),
      ]),
    ),
  );
}

function getInitialLeadSourceInputs(leadSources: ReportLeadSource[]) {
  return Object.fromEntries(
    leadSources.flatMap((source) =>
      (source.metrics ?? []).map((metric) => [
        metric.id,
        formatEditableMetricValue(
          metric.value,
          metric.value_type,
          metric.decimal_places,
        ),
      ]),
    ),
  );
}

export function ReportValuesEditor({
  reportId,
  initialStatus,
  platforms,
  leadSources,
  previousPeriodLabel,
  previousMetricValues,
  previousLeadSourceValues,
}: ReportValuesEditorProps) {
  const [metricInputs, setMetricInputs] = useState(() =>
    getInitialMetricInputs(platforms),
  );
  const [leadSourceInputs, setLeadSourceInputs] = useState(() =>
    getInitialLeadSourceInputs(leadSources),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState(initialStatus);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const parsedValues = useMemo(() => {
    const metricValues = Object.fromEntries(
      Object.entries(metricInputs).map(([id, input]) => [
        id,
        parseBrazilianNumber(input),
      ]),
    );
    const leadValues = Object.fromEntries(
      Object.entries(leadSourceInputs).map(([id, input]) => [
        id,
        parseBrazilianNumber(input),
      ]),
    );
    return { metricValues, leadValues };
  }, [leadSourceInputs, metricInputs]);

  const progress = useMemo(() => {
    const metrics = platforms.flatMap((platform) => platform.metrics);
    const metricFilled = metrics.filter((metric) => {
      const value = parsedValues.metricValues[metric.id];
      return value !== null && Number.isFinite(value);
    }).length;
    const allLeadMetrics = leadSources.flatMap((source) => source.metrics ?? []);
    const leadSourceFilled = allLeadMetrics.filter((metric) => {
      const value = parsedValues.leadValues[metric.id];
      return value !== null && Number.isFinite(value);
    }).length;
    const total = metrics.length + allLeadMetrics.length;
    const filled = metricFilled + leadSourceFilled;

    return {
      metricTotal: metrics.length,
      metricFilled,
      leadSourceTotal: allLeadMetrics.length,
      leadSourceFilled,
      percentage: total === 0 ? 100 : Math.round((filled / total) * 100),
      missingMetrics: metrics.length - metricFilled,
      missingLeadSources: allLeadMetrics.length - leadSourceFilled,
    };
  }, [leadSources, parsedValues, platforms]);

  function parsePayload(): ParsedPayload | null {
    const errors: Record<string, string> = {};
    const metrics = platforms.flatMap((platform) =>
      platform.metrics.map((metric) => {
        const value = parsedValues.metricValues[metric.id];
        if (value !== null && !Number.isFinite(value)) {
          errors[metric.id] = "Informe um número válido no padrão brasileiro.";
        } else if (
          value !== null &&
          metric.value_type === "integer" &&
          !Number.isInteger(value)
        ) {
          errors[metric.id] = "Esta métrica aceita somente números inteiros.";
        }
        return { id: metric.id, value };
      }),
    );
    const parsedLeadSources = leadSources.flatMap((source) =>
      (source.metrics ?? []).map((metric) => {
        const value = parsedValues.leadValues[metric.id];
        if (value !== null && !Number.isFinite(value)) {
          errors[metric.id] = "Informe um número válido no padrão brasileiro.";
        } else if (
          value !== null &&
          metric.value_type === "integer" &&
          !Number.isInteger(value)
        ) {
          errors[metric.id] = "Esta métrica aceita somente números inteiros.";
        }
        return { id: metric.id, value };
      }),
    );

    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setMessage({
        type: "error",
        text: "Revise os campos destacados antes de salvar.",
      });
      return null;
    }

    return { metrics, leadSources: parsedLeadSources } as ParsedPayload;
  }

  async function handleReopen() {
    setIsSaving(true);
    setMessage(null);
    const result = await reopenReportAction(reportId);
    setIsSaving(false);

    if (!result.success) {
      setMessage({ type: "error", text: result.message });
      return;
    }

    setStatus("draft");
    setMessage({ type: "success", text: result.message ?? "Relatório reaberto para edição." });
  }

  async function persistValues(markComplete: boolean): Promise<boolean> {
    const payload = parsePayload();
    if (!payload) return false;

    setIsSaving(true);
    setMessage(null);
    const result = await saveReportValuesAction({
      reportId,
      ...payload,
      markComplete,
    });
    setIsSaving(false);

    if (!result.success) {
      setMessage({ type: "error", text: result.message });
      return false;
    }

    if (!result.data) {
      setMessage({
        type: "error",
        text: "O salvamento não retornou o progresso atualizado.",
      });
      return false;
    }

    setIsDirty(false);
    setStatus(result.data.status);
    setMessage({
      type: "success",
      text: result.message ?? "Dados salvos.",
    });
    return true;
  }

  function updateMetric(id: string, value: string) {
    setMetricInputs((current) => ({ ...current, [id]: value }));
    setFieldErrors((current) => ({ ...current, [id]: "" }));
    setMessage(null);
    setIsDirty(true);
  }

  function updateLeadSource(id: string, value: string) {
    setLeadSourceInputs((current) => ({ ...current, [id]: value }));
    setFieldErrors((current) => ({ ...current, [id]: "" }));
    setMessage(null);
    setIsDirty(true);
  }

  return (
    <div className="space-y-6">
      {message ? (
        <Alert
          className={
            message.type === "success"
              ? "border-emerald-200 bg-emerald-50 dark:border-emerald-400/25 dark:bg-emerald-400/10"
              : "border-destructive/30 bg-destructive/5"
          }
          role={message.type === "error" ? "alert" : "status"}
        >
          {message.type === "success" ? (
            <CheckCircle2 aria-hidden="true" />
          ) : (
            <TriangleAlert aria-hidden="true" />
          )}
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      ) : null}

      <div
        data-report-save-bar
        className="sticky bottom-5 z-30 mx-auto max-w-4xl rounded-2xl bg-card p-2 text-foreground shadow-floating ring-1 ring-border/60"
        aria-label="Ações de salvamento do relatório"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-surface-soft px-3 py-2.5 text-sm">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-card shadow-sm ring-1 ring-border/60">
              {isDirty ? <TriangleAlert className="size-4 text-amber-500" aria-hidden="true" /> : <CheckCircle2 className="size-4 text-emerald-500" aria-hidden="true" />}
            </span>
            <div className="min-w-0">
            {isDirty ? (
                <p className="font-medium text-foreground">Alterações não salvas</p>
            ) : (
                <p className="font-medium text-foreground">Dados sincronizados</p>
            )}
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                <span>{progress.percentage}% preenchido</span>
                <span aria-hidden="true">·</span>
                <ReportStatusBadge status={status} />
              </div>
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            {status === "complete" ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" className="bg-card" disabled={isSaving}>
                    <RotateCcw aria-hidden="true" />
                    Reabrir para edição
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Reabrir este relatório para edição?</AlertDialogTitle>
                    <AlertDialogDescription>
                      O relatório voltará ao status Rascunho e todos os campos ficarão editáveis novamente. O link público (se existir) continuará funcionando até que você o despublique.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isSaving}>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      disabled={isSaving}
                      onClick={() => void handleReopen()}
                    >
                      Reabrir relatório
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
            {status !== "complete" && status !== "published" ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" className="bg-card" disabled={isSaving}>
                    Marcar como concluído
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Concluir este relatório?</AlertDialogTitle>
                    <AlertDialogDescription>
                      {progress.missingMetrics + progress.missingLeadSources > 0
                        ? `Existem ${progress.missingMetrics} métricas e ${progress.missingLeadSources} origens de leads sem preenchimento. Deseja concluir mesmo assim? As alterações pendentes serão salvas.`
                        : "Todos os campos estão preenchidos. As alterações pendentes serão salvas antes da conclusão."}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isSaving}>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      disabled={isSaving}
                      onClick={() => void persistValues(true)}
                    >
                      Concluir relatório
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
            <Button disabled={isSaving} onClick={() => void persistValues(false)}>
              {isSaving ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <Save aria-hidden="true" />
              )}
              {isSaving ? "Salvando..." : "Salvar dados"}
            </Button>
          </div>
        </div>
      </div>

      {platforms.map((platform) => (
        <Card key={platform.id} className="border-0 bg-card shadow-surface">
          <CardHeader className="px-5 pt-5 sm:px-6 sm:pt-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary">
                  <PlatformIcon platform={platform.platform_slug} size={24} />
                </span>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Plataforma</p>
                  <CardTitle className="mt-0.5 text-xl">{platform.platform_name}</CardTitle>
                </div>
              </div>
              <Badge variant="secondary">
                {platform.metrics.length} {platform.metrics.length === 1 ? "métrica" : "métricas"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-1 sm:p-4 sm:pt-1">
            <div className="hidden grid-cols-[minmax(0,1.35fr)_minmax(7rem,0.7fr)_minmax(9rem,0.8fr)_minmax(10rem,1fr)] gap-4 px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground md:grid">
              <span>Métrica</span>
              <span>{previousPeriodLabel}</span>
              <span>Mês atual</span>
              <span>Variação</span>
            </div>
            <div className="space-y-2">
              {platform.metrics.map((metric) => {
                const currentValue = parsedValues.metricValues[metric.id];
                const previousValue = previousMetricValues[metric.id] ?? null;
                const comparison = calculateComparison({
                  currentValue:
                    currentValue !== null && Number.isFinite(currentValue)
                      ? currentValue
                      : null,
                  previousValue,
                  comparisonMode: metric.comparison_mode,
                  performanceDirection: metric.performance_direction,
                });
                const errorId = `metric-error-${metric.id}`;

                return (
                  <div
                    key={metric.id}
                    className="grid gap-3 rounded-xl bg-surface-soft/72 px-4 py-4 transition-colors hover:bg-accent/35 dark:hover:bg-accent/70 md:grid-cols-[minmax(0,1.35fr)_minmax(7rem,0.7fr)_minmax(9rem,0.8fr)_minmax(10rem,1fr)] md:items-center md:gap-4"
                  >
                    <div>
                      <p className="text-sm font-medium">{metric.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {metric.value_type === "currency" ? "Valor monetário" : metric.value_type === "percentage" ? "Percentual" : "Valor numérico"}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-medium text-muted-foreground md:hidden">
                        {previousPeriodLabel}
                      </p>
                      <p className="text-sm tabular-nums">
                        {formatMetricValue(previousValue, metric.value_type, metric.decimal_places)}
                      </p>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted-foreground md:sr-only" htmlFor={`metric-${metric.id}`}>
                        Mês atual — {metric.name}
                      </label>
                      <Input
                        id={`metric-${metric.id}`}
                        value={metricInputs[metric.id] ?? ""}
                        onChange={(event) => updateMetric(metric.id, event.target.value)}
                        inputMode={metric.value_type === "integer" ? "numeric" : "decimal"}
                        placeholder={metric.value_type === "integer" ? "0" : "0,00"}
                        aria-invalid={Boolean(fieldErrors[metric.id])}
                        aria-describedby={fieldErrors[metric.id] ? errorId : undefined}
                        className="tabular-nums"
                      />
                      {fieldErrors[metric.id] ? (
                        <p id={errorId} className="mt-1 text-xs text-destructive">
                          {fieldErrors[metric.id]}
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-medium text-muted-foreground md:hidden">
                        Variação
                      </p>
                      <ComparisonIndicator
                        state={comparison.state}
                        value={formatComparisonValue(
                          comparison,
                          metric.value_type,
                          metric.decimal_places,
                        )}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ))}

      {leadSources.length > 0 ? (
        <Card className="border-0 bg-card shadow-surface">
          <CardHeader className="px-5 pt-5 sm:px-6 sm:pt-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <IconBox icon={UsersRound} tone="lilac" />
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Aquisição</p>
                  <CardTitle className="mt-0.5 text-xl">Origens de Leads</CardTitle>
                </div>
              </div>
              <Badge variant="secondary">
                {leadSources.length} {leadSources.length === 1 ? "origem" : "origens"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-1 sm:p-4 sm:pt-1 space-y-6">
            {leadSources.map((source) => (
              <div key={source.id} className="space-y-3 rounded-2xl bg-surface-soft/40 p-4 ring-1 ring-border/40">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <span>{source.name}</span>
                  <Badge variant="outline" className="text-[10px]">
                    {source.metrics.length} {source.metrics.length === 1 ? "métrica" : "métricas"}
                  </Badge>
                </h3>

                <div className="hidden grid-cols-[minmax(0,1.35fr)_minmax(7rem,0.7fr)_minmax(9rem,0.8fr)_minmax(10rem,1fr)] gap-4 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground md:grid">
                  <span>Métrica</span>
                  <span>{previousPeriodLabel}</span>
                  <span>Mês atual</span>
                  <span>Variação</span>
                </div>

                <div className="space-y-2">
                  {source.metrics.map((metric) => {
                    const currentValue = parsedValues.leadValues[metric.id];
                    const previousValue = previousLeadSourceValues[metric.id] ?? null;
                    const comparison = calculateComparison({
                      currentValue:
                        currentValue !== null && Number.isFinite(currentValue)
                          ? currentValue
                          : null,
                      previousValue,
                      comparisonMode: metric.comparison_mode,
                      performanceDirection: metric.performance_direction,
                    });
                    const errorId = `lead-metric-error-${metric.id}`;

                    return (
                      <div
                        key={metric.id}
                        className="grid gap-3 rounded-xl bg-card px-4 py-3.5 transition-colors hover:bg-accent/35 dark:hover:bg-accent/70 md:grid-cols-[minmax(0,1.35fr)_minmax(7rem,0.7fr)_minmax(9rem,0.8fr)_minmax(10rem,1fr)] md:items-center md:gap-4"
                      >
                        <div>
                          <p className="text-sm font-medium">{metric.name}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {metric.value_type === "currency"
                              ? "Valor monetário"
                              : metric.value_type === "percentage"
                                ? "Percentual"
                                : "Valor numérico"}
                          </p>
                        </div>
                        <div>
                          <p className="mb-1 text-xs font-medium text-muted-foreground md:hidden">
                            {previousPeriodLabel}
                          </p>
                          <p className="text-sm tabular-nums">
                            {formatMetricValue(
                              previousValue,
                              metric.value_type,
                              metric.decimal_places,
                            )}
                          </p>
                        </div>
                        <div>
                          <label
                            className="mb-1 block text-xs font-medium text-muted-foreground md:sr-only"
                            htmlFor={`lead-metric-${metric.id}`}
                          >
                            Mês atual — {source.name} / {metric.name}
                          </label>
                          <Input
                            id={`lead-metric-${metric.id}`}
                            value={leadSourceInputs[metric.id] ?? ""}
                            onChange={(event) =>
                              updateLeadSource(metric.id, event.target.value)
                            }
                            inputMode={
                              metric.value_type === "integer"
                                ? "numeric"
                                : "decimal"
                            }
                            placeholder={
                              metric.value_type === "integer" ? "0" : "0,00"
                            }
                            aria-invalid={Boolean(fieldErrors[metric.id])}
                            aria-describedby={
                              fieldErrors[metric.id] ? errorId : undefined
                            }
                            className="tabular-nums"
                          />
                          {fieldErrors[metric.id] ? (
                            <p id={errorId} className="mt-1 text-xs text-destructive">
                              {fieldErrors[metric.id]}
                            </p>
                          ) : null}
                        </div>
                        <div>
                          <p className="mb-1 text-xs font-medium text-muted-foreground md:hidden">
                            Variação
                          </p>
                          <ComparisonIndicator
                            state={comparison.state}
                            value={formatComparisonValue(
                              comparison,
                              metric.value_type,
                              metric.decimal_places,
                            )}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

    </div>
  );
}
