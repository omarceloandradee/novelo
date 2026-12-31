import type { ReportStatus } from "@/types/report";
import type { ConsolidatedReportStatus } from "@/types/database";

const monthFormatter = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Sao_Paulo",
});

export const reportStatusLabels: Record<ReportStatus, string> = {
  draft: "Rascunho",
  complete: "Concluído",
  published: "Publicado",
};

export const consolidatedReportStatusLabels: Record<ConsolidatedReportStatus, string> = {
  draft: "Rascunho",
  published: "Publicado",
};

export function formatReportPeriod(periodStart: string) {
  const label = monthFormatter.format(new Date(`${periodStart}T00:00:00Z`));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatReportDate(value: string) {
  return dateFormatter.format(new Date(value));
}

export function getPreviousReportPeriod(periodStart: string) {
  const [year, month] = periodStart.split("-").map(Number);
  if (month === 1) return `${year - 1}-12-01`;
  return `${year}-${String(month - 1).padStart(2, "0")}-01`;
}
