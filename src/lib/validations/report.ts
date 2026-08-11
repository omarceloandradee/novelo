import { z } from "zod";

import { uuidSchema } from "@/lib/validations/client";

const monthPattern = /^(\d{4})-(0[1-9]|1[0-2])$/;

export const createReportSchema = z.object({
  clientId: uuidSchema,
  month: z
    .string()
    .regex(monthPattern, "Informe um mês de referência válido.")
    .refine((value) => {
      const year = Number(value.slice(0, 4));
      return year >= 2000 && year <= 2200;
    }, "Informe um ano entre 2000 e 2200."),
});

export const reportStatusSchema = z.enum(["draft", "complete", "published"]);

export const reportFiltersSchema = z.object({
  clientId: z.union([z.literal(""), uuidSchema]).optional(),
  year: z.coerce.number().int().min(2000).max(2200).optional(),
  status: z.union([z.literal(""), reportStatusSchema]).optional(),
});

const reportMetricValueSchema = z.object({
  id: uuidSchema,
  value: z.number().finite().nullable(),
});

const reportLeadSourceValueSchema = z.object({
  id: uuidSchema,
  value: z.number().int().nonnegative().nullable(),
});

export const saveReportValuesSchema = z.object({
  reportId: uuidSchema,
  metrics: z.array(reportMetricValueSchema).max(1000),
  leadSources: z.array(reportLeadSourceValueSchema).max(1000),
  markComplete: z.boolean().default(false),
});

export const savedReportProgressSchema = z.object({
  status: reportStatusSchema,
  metricTotal: z.number().int().nonnegative(),
  metricFilled: z.number().int().nonnegative(),
  leadSourceTotal: z.number().int().nonnegative(),
  leadSourceFilled: z.number().int().nonnegative(),
});

export const publicLinkResultSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43,128}$/),
  isActive: z.literal(true),
});

export const reportPublicationComparisonSchema = z.object({
  reportId: uuidSchema,
  allowUnpublishedPreviousComparison: z.boolean(),
});

export function monthToPeriodStart(month: string) {
  return `${month}-01`;
}
