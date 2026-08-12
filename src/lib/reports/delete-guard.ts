export type ReportConsolidatedUsage = {
  consolidatedReportId: string;
  title: string;
  status: "draft" | "published";
};

export function getReportDeleteBlockMessage(
  usages: ReportConsolidatedUsage[],
): string | null {
  if (usages.length === 0) return null;

  const publishedUsage = usages.find((usage) => usage.status === "published");
  if (publishedUsage) {
    return `Este relatório faz parte do consolidado publicado "${publishedUsage.title}". Despublique ou ajuste o consolidado antes de excluir.`;
  }

  const draftUsage = usages[0];
  return `Este relatório faz parte de um relatório consolidado${draftUsage.title ? ` ("${draftUsage.title}")` : ""}. Remova-o do consolidado antes de excluir.`;
}

export function getReportDeleteErrorMessage(error: {
  code?: string;
  message?: string;
} | null): string | null {
  if (!error) return null;
  if (error.code === "23503") {
    return "Este relatório faz parte de um relatório consolidado. Remova-o do consolidado antes de excluir.";
  }
  return null;
}
