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
import { SuccessMessage } from "@/components/shared/success-message";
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

const metricColumns = "grid-cols-[minmax(0,1.25fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)]";
const metricHeaderClass = `hidden ${metricColumns} gap-4 px-3 pt-3 pb-2 text-xs font-semibold text-muted-foreground @min-[38rem]:grid`;
const metricRowClass =
  "grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-xl px-3 py-3 transition-colors duration-200 hover:bg-accent focus-within:bg-accent motion-reduce:transition-none @min-[38rem]:grid-cols-[minmax(0,1.25fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] @min-[38rem]:items-center @min-[38rem]:gap-4";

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
      {message?.type === "success" ? (
        <SuccessMessage>{message.text}</SuccessMessage>
      ) : message ? (
        <Alert className="border-destructive/30 bg-destructive/5" role="alert">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      ) : null}

      <div
        data-report-save-bar
        className="sticky bottom-5 z-30 rounded-2xl border border-border bg-card px-4 py-3 text-foreground shadow-floating sm:px-5"
        aria-label="Ações de salvamento do relatório"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-2.5 text-sm">
            {isDirty ? <TriangleAlert className="size-5 shrink-0 text-warning" aria-hidden="true" /> : <CheckCircle2 className="size-5 shrink-0 text-positive" aria-hidden="true" />}
            <div className="min-w-0">
              <p className="font-semibold">{isDirty ? "Alterações não salvas" : "Dados sincronizados"}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="tabular-nums">{progress.percentage}% preenchido</span>
                <span aria-hidden="true">·</span>
                <ReportStatusBadge status={status} />
              </div>
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap lg:justify-end">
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
          <CardHeader className="border-b border-border px-4 pb-4 pt-5 sm:px-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <PlatformIcon platform={platform.platform_slug} size={30} />
                <CardTitle className="text-lg sm:text-xl">{platform.platform_name}</CardTitle>
              </div>
              <span className="shrink-0 text-xs font-medium text-muted-foreground">
                {platform.metrics.length} {platform.metrics.length === 1 ? "métrica" : "métricas"}
              </span>
            </div>
          </CardHeader>
          <CardContent className="@container px-2 pb-3 sm:px-3">
            <div className={metricHeaderClass}>
              <span>Métrica</span>
              <span>{previousPeriodLabel}</span>
              <span>Mês atual</span>
              <span>Variação</span>
            </div>
            <div className="space-y-1">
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
                    className={metricRowClass}
                  >
                    <div className="col-span-2 min-w-0 @min-[38rem]:col-span-1">
                      <p className="text-sm font-semibold wrap-break-word">{metric.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {metric.value_type === "currency" ? "Valor monetário" : metric.value_type === "percentage" ? "Percentual" : "Valor numérico"}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-medium text-muted-foreground @min-[38rem]:hidden">
                        {previousPeriodLabel}
                      </p>
                      <p className="text-sm tabular-nums">
                        {formatMetricValue(previousValue, metric.value_type, metric.decimal_places)}
                      </p>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted-foreground @min-[38rem]:sr-only" htmlFor={`metric-${metric.id}`}>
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
                    <div className="col-span-2 min-w-0 @min-[38rem]:col-span-1">
                      <p className="mb-1 text-xs font-medium text-muted-foreground @min-[38rem]:hidden">
                        Variação
                      </p>
                      <ComparisonIndicator
                        variant="inline"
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
          <CardHeader className="border-b border-border px-4 pb-4 pt-5 sm:px-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <IconBox icon={UsersRound} tone="lime" />
                <CardTitle className="text-lg sm:text-xl">Origens de Leads</CardTitle>
              </div>
              <span className="shrink-0 text-xs font-medium text-muted-foreground">
                {leadSources.length} {leadSources.length === 1 ? "origem" : "origens"}
              </span>
            </div>
          </CardHeader>
          <CardContent className="@container px-2 pb-3 sm:px-3">
            {leadSources.map((source) => (
              <div key={source.id} className="py-3 first:pt-2 not-first:border-t not-first:border-border">
                <h3 className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2 text-sm font-semibold">
                  <span>{source.name}</span>
                  <span className="text-xs font-medium text-muted-foreground">
                    {source.metrics.length} {source.metrics.length === 1 ? "métrica" : "métricas"}
                  </span>
                </h3>

                <div className={metricHeaderClass}>
                  <span>Métrica</span>
                  <span>{previousPeriodLabel}</span>
                  <span>Mês atual</span>
                  <span>Variação</span>
                </div>

                <div className="space-y-1">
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
                        className={metricRowClass}
                      >
                        <div className="col-span-2 min-w-0 @min-[38rem]:col-span-1">
                          <p className="text-sm font-semibold wrap-break-word">{metric.name}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {metric.value_type === "currency"
                              ? "Valor monetário"
                              : metric.value_type === "percentage"
                                ? "Percentual"
                                : "Valor numérico"}
                          </p>
                        </div>
                        <div>
                          <p className="mb-1 text-xs font-medium text-muted-foreground @min-[38rem]:hidden">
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
                            className="mb-1 block text-xs font-medium text-muted-foreground @min-[38rem]:sr-only"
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
                        <div className="col-span-2 min-w-0 @min-[38rem]:col-span-1">
                          <p className="mb-1 text-xs font-medium text-muted-foreground @min-[38rem]:hidden">
                            Variação
                          </p>
                          <ComparisonIndicator
                            variant="inline"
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
