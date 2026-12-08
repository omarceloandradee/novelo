"use client";

import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  LoaderCircle,
  RefreshCw,
  Unlink,
} from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore, useTransition } from "react";

import {
  publishReportAction,
  regeneratePublicLinkAction,
  saveReportPublicationComparisonAction,
  unpublishReportAction,
} from "@/app/(dashboard)/relatorios/actions";
import { PrintReportButton } from "@/components/reports/print-report-button";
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
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { getPublicReportPath, isPublicReportAvailable } from "@/lib/reports/public-link";
import type { ReportStatus } from "@/types/report";

const subscribeToOrigin = () => () => undefined;

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    return copied;
  }
}

export function PublicationControls({
  reportId,
  initialStatus,
  initialToken,
  expiresAt,
  initialAllowUnpublishedPreviousComparison,
}: {
  reportId: string;
  initialStatus: ReportStatus;
  initialToken: string | null;
  expiresAt: string | null;
  initialAllowUnpublishedPreviousComparison: boolean;
}) {
  const origin = useSyncExternalStore(
    subscribeToOrigin,
    () => window.location.origin,
    () => "",
  );
  const [status, setStatus] = useState(initialStatus);
  const [token, setToken] = useState(initialToken);
  const [allowUnpublishedPreviousComparison, setAllowUnpublishedPreviousComparison] = useState(
    initialAllowUnpublishedPreviousComparison,
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const path = token && isPublicReportAvailable({ status, isActive: true, expiresAt })
    ? getPublicReportPath(token)
    : null;
  const publicUrl = path ? `${origin}${path}` : "";

  function showFeedback(type: "success" | "error", text: string) {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 3000);
  }

  function publish() {
    startTransition(async () => {
      const result = await publishReportAction(reportId);
      if (!result.success) return showFeedback("error", result.message);
      setToken(result.data?.token ?? null);
      setStatus("published");
      showFeedback("success", result.message ?? "Relatório publicado.");
    });
  }

  function savePublicationComparison(checked: boolean) {
    startTransition(async () => {
      const result = await saveReportPublicationComparisonAction({
        reportId,
        allowUnpublishedPreviousComparison: checked,
      });
      if (!result.success) return showFeedback("error", result.message);
      setAllowUnpublishedPreviousComparison(checked);
      showFeedback("success", result.message ?? "Configuração de comparativos atualizada.");
    });
  }

  function unpublish() {
    startTransition(async () => {
      const result = await unpublishReportAction(reportId);
      if (!result.success) return showFeedback("error", result.message);
      setToken(null);
      setStatus("complete");
      showFeedback("success", result.message ?? "Relatório despublicado.");
    });
  }

  function regenerate() {
    startTransition(async () => {
      const result = await regeneratePublicLinkAction(reportId);
      if (!result.success) return showFeedback("error", result.message);
      setToken(result.data?.token ?? null);
      showFeedback("success", result.message ?? "Novo link gerado.");
    });
  }

  async function copyLink() {
    if (!publicUrl) return;
    const copied = await copyText(publicUrl);
    showFeedback(
      copied ? "success" : "error",
      copied
        ? "Link copiado."
        : "Não foi possível copiar automaticamente. Selecione o link no campo.",
    );
  }

  return (
    <section
      className="surface-panel p-5 sm:p-6"
      aria-labelledby="publication-title"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="publication-title" className="font-semibold">
                Publicação e exportação
              </h2>
              {status === "published" ? (
                <Badge className="rounded-full border-emerald-200 bg-emerald-50 px-3 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300 dark:hover:bg-emerald-400/15">
                  <Check aria-hidden="true" />
                  Publicado
                </Badge>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {status === "draft"
                ? "Conclua o relatório na tela de edição antes de publicar."
                : status === "complete"
                  ? "Publique para gerar um acesso seguro sem login."
                  : "O link público reflete os dados salvos mais recentes."}
            </p>
          </div>
          <PrintReportButton printPath={`/imprimir/${reportId}`} />
        </div>

        {status === "complete" ? (
          <Button className="self-start rounded-full px-5" disabled={isPending} onClick={publish}>
            {isPending ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : (
              <Link2 aria-hidden="true" />
            )}
            {isPending ? "Publicando..." : "Publicar relatório"}
          </Button>
        ) : null}

        <div className="flex items-start justify-between gap-4 rounded-xl bg-surface-soft p-4 sm:p-5">
          <div className="space-y-1 pr-2">
            <label htmlFor="allow-unpublished-previous-comparison" className="text-sm font-medium">
              Exibir comparativos do mês anterior mesmo que ele não esteja publicado
            </label>
            <p className="text-sm leading-5 text-muted-foreground">
              Qualquer pessoa com o link poderá ver os valores comparativos do mês anterior concluído. Consolidados publicados com este relatório podem guardar esses valores no snapshot.
            </p>
          </div>
          <Switch
            id="allow-unpublished-previous-comparison"
            checked={allowUnpublishedPreviousComparison}
            disabled={isPending}
            onCheckedChange={savePublicationComparison}
            className="!border-primary/20 opacity-100 shadow-sm transition-colors data-unchecked:!bg-novelo-lavender dark:data-unchecked:!bg-novelo-violet/45 data-checked:!bg-primary"
            aria-label="Exibir comparativos do mês anterior mesmo que ele não esteja publicado"
          />
        </div>

        {status === "published" ? (
          <div className="space-y-4 rounded-xl bg-surface-soft p-4 sm:p-5">
            {path ? (
              <>
                <label htmlFor="public-report-url" className="text-sm font-medium">
                  Link público
                </label>
                <div className="flex flex-col gap-2 lg:flex-row">
                  <Input
                    id="public-report-url"
                    value={publicUrl || path}
                    readOnly
                    className="font-mono text-xs"
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={copyLink} disabled={isPending}>
                      <Copy aria-hidden="true" />
                      Copiar link
                    </Button>
                    <Button variant="outline" asChild>
                      <Link href={path} target="_blank" rel="noopener noreferrer">
                        <ExternalLink aria-hidden="true" />
                        Abrir link
                      </Link>
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">O link público está indisponível.</p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" disabled={isPending}>
                    <RefreshCw aria-hidden="true" />
                    Gerar novo link
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Gerar um novo link?</AlertDialogTitle>
                    <AlertDialogDescription>
                      O link atual deixará de funcionar imediatamente. Caso exista, a data de expiração será mantida.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={regenerate}>
                      Gerar novo link
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" disabled={isPending}>
                    <Unlink aria-hidden="true" />
                    Despublicar
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Despublicar relatório?</AlertDialogTitle>
                    <AlertDialogDescription>
                      O link público deixará de funcionar. O relatório voltará ao status concluído.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={unpublish}>
                      Despublicar
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        ) : null}

        <p
          className={
            feedback?.type === "error"
              ? "text-sm text-destructive"
              : "text-sm text-muted-foreground"
          }
          aria-live="polite"
        >
          {feedback?.text ?? "Na janela de impressão, escolha “Salvar como PDF”."}
        </p>
      </div>
    </section>
  );
}
