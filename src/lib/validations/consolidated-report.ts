import { z } from "zod";

import { uuidSchema } from "@/lib/validations/client";

export const consolidatedReportStatusSchema = z.enum(["draft", "published"]);

export const consolidatedReportFiltersSchema = z.object({
  clientId: z.union([z.literal(""), uuidSchema]).optional(),
  year: z.coerce.number().int().min(2000).max(2200).optional(),
  status: z.union([z.literal(""), consolidatedReportStatusSchema]).optional(),
});

export const consolidatedReportTitleSchema = z
  .string()
  .trim()
  .min(1, "Informe um título para o relatório consolidado.")
  .max(160, "O título deve ter no máximo 160 caracteres.");

const consolidatedReportIdsSchema = z
  .array(uuidSchema)
  .min(2, "Selecione pelo menos dois relatórios mensais.")
  .refine((reportIds) => new Set(reportIds).size === reportIds.length, {
    message: "Os relatórios mensais selecionados devem ser únicos.",
  });

export const createConsolidatedReportSchema = z.object({
  clientId: uuidSchema,
  title: consolidatedReportTitleSchema,
  reportIds: consolidatedReportIdsSchema,
});

export const updateConsolidatedReportSchema = z.object({
  title: consolidatedReportTitleSchema,
  reportIds: consolidatedReportIdsSchema,
});

export type CreateConsolidatedReportInput = z.input<
  typeof createConsolidatedReportSchema
>;
export type CreateConsolidatedReportValues = z.output<
  typeof createConsolidatedReportSchema
>;
export type UpdateConsolidatedReportInput = z.input<
  typeof updateConsolidatedReportSchema
>;
export type UpdateConsolidatedReportValues = z.output<
  typeof updateConsolidatedReportSchema
>;
