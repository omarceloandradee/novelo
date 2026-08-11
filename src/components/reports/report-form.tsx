"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarRange, Layers3, LoaderCircle, Save } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { createReportAction } from "@/app/(dashboard)/relatorios/actions";
import { AppSurface, IconBox } from "@/components/shared/product-ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createReportSchema } from "@/lib/validations/report";

type ReportFormValues = z.infer<typeof createReportSchema>;

function getCurrentMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return `${year}-${month}`;
}

export function ReportForm({ clients }: { clients: { id: string; name: string }[] }) {
  const router = useRouter();
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ReportFormValues>({
    resolver: zodResolver(createReportSchema),
    defaultValues: { clientId: "", month: getCurrentMonth() },
  });

  async function onSubmit(values: ReportFormValues) {
    const result = await createReportAction(values);
    if (!result.success) {
      setError("root", { message: result.message });
      return;
    }
    router.push(`/relatorios/${result.data?.id}?statusMessage=created`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      {errors.root?.message ? (
        <Alert variant="destructive"><AlertDescription>{errors.root.message}</AlertDescription></Alert>
      ) : null}

      {!clients.length ? (
        <Alert><AlertDescription>Cadastre ou ative um cliente antes de criar um relatório.</AlertDescription></Alert>
      ) : null}

      <AppSurface>
        <div className="flex items-center gap-3 border-b border-border/70 p-6 sm:px-8 sm:py-7">
          <IconBox icon={CalendarRange} tone="violet" />
          <div>
            <h2 className="font-heading text-xl font-semibold tracking-tight">Defina o novo ciclo</h2>
            <p className="text-sm text-muted-foreground">O snapshot será criado a partir da configuração atual.</p>
          </div>
        </div>

        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.65fr)]">
          <div className="grid gap-5 rounded-2xl bg-surface-soft p-5 sm:p-6 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="report-client">Cliente *</Label>
              <Controller
                control={control}
                name="clientId"
                render={({ field }) => (
                  <Select value={field.value} disabled={isSubmitting} onValueChange={field.onChange}>
                    <SelectTrigger id="report-client" className="w-full" aria-invalid={Boolean(errors.clientId)}>
                      <SelectValue placeholder="Selecione um cliente" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map((client) => <SelectItem key={client.id} value={client.id}>{client.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.clientId ? <p className="text-sm text-destructive">{errors.clientId.message}</p> : null}
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="month">Mês de referência *</Label>
              <Input
                id="month"
                type="month"
                min="2000-01"
                max="2200-12"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.month)}
                {...register("month")}
              />
              {errors.month ? <p className="text-sm text-destructive">{errors.month.message}</p> : null}
            </div>
          </div>

          <aside className="purple-surface flex min-h-64 flex-col justify-between rounded-2xl bg-primary-container p-6 text-white">
            <IconBox icon={Layers3} tone="violet" />
            <div className="mt-8">
              <p className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-white/55">Snapshot protegido</p>
              <p className="font-heading mt-2 text-lg font-semibold leading-6">Configuração preservada no tempo</p>
              <p className="mt-2 text-sm leading-6 text-white/55">
                Plataformas, métricas e origens ativas serão copiadas. Alterações futuras não modificarão este relatório.
              </p>
            </div>
          </aside>
        </div>
        <div className="flex flex-col-reverse gap-3 border-t border-border/70 bg-muted/45 p-4 sm:flex-row sm:justify-end sm:px-8">
          <Button variant="outline" asChild><Link href="/relatorios">Cancelar</Link></Button>
          <Button type="submit" disabled={isSubmitting || !clients.length}>
            {isSubmitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
            {isSubmitting ? "Criando..." : "Criar relatório"}
          </Button>
        </div>
      </AppSurface>
    </form>
  );
}
