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
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";

import {
  publishConsolidatedReportAction,
  regenerateConsolidatedPublicLinkAction,
  unpublishConsolidatedReportAction,
} from "@/app/(dashboard)/relatorios/consolidados/actions";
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
import { getPublicConsolidatedReportPath, isPublicReportAvailable } from "@/lib/reports/public-link";
import type { ConsolidatedReportStatus } from "@/types/database";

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

export function ConsolidatedPublicationControls({
  consolidatedReportId,
  initialStatus,
  initialToken,
  expiresAt,
  canPublish = true,
}: {
  consolidatedReportId: string;
  initialStatus: ConsolidatedReportStatus;
  initialToken: string | null;
  expiresAt: string | null;
  canPublish?: boolean;
}) {
  const router = useRouter();
  const origin = useSyncExternalStore(
    subscribeToOrigin,
    () => window.location.origin,
    () => "",
  );
  const [status, setStatus] = useState(initialStatus);
  const [token, setToken] = useState(initialToken);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const path = token && isPublicReportAvailable({ status, isActive: true, expiresAt })
    ? getPublicConsolidatedReportPath(token)
    : null;
  const publicUrl = path ? `${origin}${path}` : "";

  function showFeedback(type: "success" | "error", text: string) {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 3500);
  }

  function publish() {
    startTransition(async () => {
      const result = await publishConsolidatedReportAction(consolidatedReportId);
      if (!result.success) return showFeedback("error", result.message);
      setToken(result.data?.token ?? null);
      setStatus("published");
      showFeedback("success", result.message ?? "Relatório consolidado publicado.");
      router.refresh();
    });
  }

  function unpublish() {
    startTransition(async () => {
      const result = await unpublishConsolidatedReportAction(consolidatedReportId);
      if (!result.success) return showFeedback("error", result.message);
      setToken(null);
      setStatus("draft");
      showFeedback("success", result.message ?? "Relatório consolidado despublicado.");
      router.refresh();
    });
  }

  function regenerate() {
    startTransition(async () => {
      const result = await regenerateConsolidatedPublicLinkAction(
        consolidatedReportId,
      );
      if (!result.success) return showFeedback("error", result.message);
      setToken(result.data?.token ?? null);
      showFeedback("success", result.message ?? "Novo link gerado.");
      router.refresh();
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
    <section className="surface-panel p-5 sm:p-6" aria-labelledby="consolidated-publication-title">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="consolidated-publication-title" className="font-semibold">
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
                ? "Publique para criar um snapshot congelado e um link público seguro."
                : "Este link mostra o snapshot congelado desta publicação."}
            </p>
          </div>
          {status === "published" && path ? (
            <PrintReportButton printPath={`/c/${token}/imprimir`} />
          ) : null}
        </div>

        {status === "draft" ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                className="self-start rounded-full px-5"
                disabled={isPending || !canPublish}
              >
                {isPending ? (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                ) : (
                  <Link2 aria-hidden="true" />
                )}
                {isPending ? "Publicando..." : "Publicar"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Publicar relatório consolidado?</AlertDialogTitle>
                <AlertDialogDescription>
                  Será criado um snapshot congelado. Alterações posteriores nos relatórios mensais não mudarão esta publicação; para editar a composição, será necessário despublicar.
                  O link também exibirá valores de períodos concluídos ainda não publicados quando essa comparação estiver habilitada nos relatórios selecionados.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={publish}>Publicar</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}

        {status === "draft" && !canPublish ? (
          <p className="text-sm text-muted-foreground">
            A publicação estará disponível quando a composição tiver pelo menos dois relatórios mensais publicados.
          </p>
        ) : null}

        {status === "published" ? (
          <div className="space-y-4 rounded-xl bg-surface-soft p-4 sm:p-5">
            {path ? (
              <>
                <label htmlFor="public-consolidated-report-url" className="text-sm font-medium">
                  Link público
                </label>
                <div className="flex flex-col gap-2 lg:flex-row">
                  <Input
                    id="public-consolidated-report-url"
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
                      O link atual deixará de funcionar imediatamente. Caso exista, a data de expiração será mantida. O snapshot publicado continuará exatamente o mesmo.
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
                    <AlertDialogTitle>Despublicar relatório consolidado?</AlertDialogTitle>
                    <AlertDialogDescription>
                      O link público atual ficará indisponível. O relatório voltará para rascunho e poderá ser editado e publicado novamente depois.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={unpublish}>Despublicar</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        ) : null}

        {feedback ? (
          <p
            className={
              feedback.type === "error"
                ? "text-sm text-destructive"
                : "text-sm text-muted-foreground"
            }
            aria-live="polite"
          >
            {feedback.text}
          </p>
        ) : null}
      </div>
    </section>
  );
}
