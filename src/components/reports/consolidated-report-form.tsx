"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, LoaderCircle, Save } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import {
  createConsolidatedReportDraftAction,
  updateConsolidatedReportDraftAction,
} from "@/app/(dashboard)/relatorios/consolidados/actions";
import { AppSurface, IconBox } from "@/components/shared/product-ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sortConsolidatedPeriods } from "@/lib/consolidated-reports/model";
import { formatReportPeriod } from "@/lib/reports/format";
import {
  createConsolidatedReportSchema,
  updateConsolidatedReportSchema,
} from "@/lib/validations/consolidated-report";
import type {
  AvailableConsolidatedReport,
  ConsolidatedReportPeriod,
} from "@/types/consolidated-report";

type FormValues = {
  title: string;
  reportIds: string[];
};

const formSchema = z.object({
  title: createConsolidatedReportSchema.shape.title,
  reportIds: createConsolidatedReportSchema.shape.reportIds,
});

type ConsolidatedReportFormProps = {
  client: { id: string; name: string };
  reports: AvailableConsolidatedReport[];
  selectedPeriods?: ConsolidatedReportPeriod[];
  consolidatedReportId?: string;
  initialTitle?: string;
};

export function ConsolidatedReportForm({
  client,
  reports,
  selectedPeriods = [],
  consolidatedReportId,
  initialTitle = "Relat\u00f3rio consolidado de marketing",
}: ConsolidatedReportFormProps) {
  const router = useRouter();
  const isEditing = Boolean(consolidatedReportId);
  const unavailableSelectedPeriods = selectedPeriods.filter(
    (period) => period.status !== "published",
  );
  const availableById = new Map(reports.map((report) => [report.id, report]));
  const selectedIds = selectedPeriods.map((period) => period.id);
  const reportChoices = useMemo(
    () =>
      sortConsolidatedPeriods([
        ...reports,
        ...unavailableSelectedPeriods.map((period) => ({
          id: period.id,
          periodStart: period.periodStart,
          status: period.status,
        })),
      ]).filter(
        (report, index, allReports) =>
          allReports.findIndex((candidate) => candidate.id === report.id) === index,
      ),
    [reports, unavailableSelectedPeriods],
  );
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(isEditing ? updateConsolidatedReportSchema : formSchema),
    defaultValues: { title: initialTitle, reportIds: selectedIds },
  });
  const selectedReportIds = useWatch({ control, name: "reportIds" }) ?? [];
  const selectedReportLabels = sortConsolidatedPeriods(
    selectedReportIds.flatMap((reportId) => {
      const report = availableById.get(reportId) ?? selectedPeriods.find((period) => period.id === reportId);
      return report ? [{ periodStart: report.periodStart }] : [];
    }),
  ).map((report) => formatReportPeriod(report.periodStart));

  async function onSubmit(values: FormValues) {
    const result = isEditing && consolidatedReportId
      ? await updateConsolidatedReportDraftAction({
          consolidatedReportId,
          title: values.title,
          reportIds: values.reportIds,
        })
      : await createConsolidatedReportDraftAction({
          clientId: client.id,
          title: values.title,
          reportIds: values.reportIds,
        });

    if (!result.success) {
      setError("root", { message: result.message });
      return;
    }

    const id = result.data?.id ?? consolidatedReportId;
    if (!id) {
      setError("root", { message: "N\u00e3o foi poss\u00edvel abrir o rascunho criado." });
      return;
    }
    router.push(`/relatorios/consolidados/${id}`);
    router.refresh();
  }

  const canSubmit = reports.length >= 2 && selectedReportIds.length >= 2 && !unavailableSelectedPeriods.length;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      {errors.root?.message ? (
        <Alert variant="destructive"><AlertDescription>{errors.root.message}</AlertDescription></Alert>
      ) : null}
      {unavailableSelectedPeriods.length ? (
        <Alert className="border-amber-200 bg-amber-50 dark:border-amber-400/25 dark:bg-amber-400/10">
          <AlertDescription>
            {"Um per\u00edodo j\u00e1 selecionado deixou de estar publicado. Revise a composi\u00e7\u00e3o antes de salvar."}
          </AlertDescription>
        </Alert>
      ) : null}

      <AppSurface>
        <div className="flex items-center gap-3 border-b border-border/70 p-6 sm:px-8 sm:py-7">
          <IconBox icon={CalendarDays} tone="violet" />
          <div>
            <h2 className="font-heading text-xl font-semibold tracking-tight">
              {isEditing ? "Edite a composi\u00e7\u00e3o" : "Selecione os per\u00edodos"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {client.name} {"\u00b7 selecione pelo menos dois relat\u00f3rios mensais publicados."}
            </p>
          </div>
        </div>

        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.65fr)]">
          <div className="space-y-6 rounded-2xl bg-surface-soft p-5 sm:p-6">
            <div className="space-y-2">
              <Label htmlFor="consolidated-title">{"T\u00edtulo *"}</Label>
              <Input
                id="consolidated-title"
                maxLength={160}
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.title)}
                {...register("title")}
              />
              {errors.title ? <p className="text-sm text-destructive">{errors.title.message}</p> : null}
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">Meses publicados *</legend>
              <p className="text-xs leading-5 text-muted-foreground">
                {"A ordem final \u00e9 sempre cronol\u00f3gica, mesmo que a sele\u00e7\u00e3o seja feita em outra ordem."}
              </p>
              <Controller
                control={control}
                name="reportIds"
                render={({ field }) => (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {reportChoices.map((report) => {
                      const isUnavailable = report.status !== "published";
                      const checked = field.value.includes(report.id);
                      return (
                        <label
                          key={report.id}
                          className="group/field flex min-h-15 cursor-pointer items-center gap-3 rounded-xl border border-border/70 bg-card px-4 py-3 transition-colors hover:border-primary/30"
                        >
                          <Checkbox
                            checked={checked}
                            disabled={isSubmitting || isUnavailable}
                            aria-label={`Selecionar ${formatReportPeriod(report.periodStart)}`}
                            onCheckedChange={(nextValue) => {
                              field.onChange(
                                nextValue
                                  ? [...field.value, report.id]
                                  : field.value.filter((id) => id !== report.id),
                              );
                            }}
                          />
                          <span className="min-w-0">
                            <span className="block font-medium">{formatReportPeriod(report.periodStart)}</span>
                            <span className={`mt-0.5 block text-xs ${isUnavailable ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`}>
                              {isUnavailable ? "N\u00e3o est\u00e1 mais publicado" : "Publicado"}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              />
              {errors.reportIds ? <p className="text-sm text-destructive">{errors.reportIds.message}</p> : null}
            </fieldset>
          </div>

          <aside className="purple-surface rounded-2xl bg-primary-container p-6 text-white">
            <p className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-white/55">{"Revis\u00e3o"}</p>
            <p className="font-heading mt-3 text-xl font-semibold">{selectedReportIds.length} {selectedReportIds.length === 1 ? "m\u00eas selecionado" : "meses selecionados"}</p>
            <p className="mt-3 text-sm leading-6 text-white/60">
              {selectedReportLabels.length
                ? selectedReportLabels.join(" \u00b7 ")
                : "Selecione pelo menos dois meses para continuar."}
            </p>
          </aside>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-border/70 bg-muted/45 p-4 sm:flex-row sm:justify-end sm:px-8">
          <Button variant="outline" asChild>
            <Link href={isEditing && consolidatedReportId ? `/relatorios/consolidados/${consolidatedReportId}` : "/relatorios?tipo=consolidados"}>
              Cancelar
            </Link>
          </Button>
          <Button type="submit" disabled={isSubmitting || !canSubmit}>
            {isSubmitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
            {isSubmitting ? "Salvando..." : isEditing ? "Salvar altera\u00e7\u00f5es" : "Salvar rascunho"}
          </Button>
        </div>
      </AppSurface>
    </form>
  );
}
