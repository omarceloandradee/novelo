import { z } from "zod";

import type { ReportDashboardSource } from "@/types/report-dashboard";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const nullableValueSchema = z.number().finite().nullable();

const metricSchema = z.object({
  key: z.string().min(1),
  name: z.string().min(1),
  slug: z.string().min(1),
  valueType: z.enum(["integer", "number", "decimal", "percentage", "currency"]),
  performanceDirection: z.enum([
    "higher_is_better",
    "lower_is_better",
    "neutral",
  ]),
  comparisonMode: z.enum(["percentage", "absolute", "none"]),
  decimalPlaces: z.number().int().min(0).max(6),
  sortOrder: z.number().int(),
  currentValue: nullableValueSchema,
  previousValue: nullableValueSchema,
});

export const publicReportPayloadSchema = z.object({
  report: z.object({
    status: z.literal("published"),
    periodStart: dateSchema,
    previousPeriodStart: dateSchema,
    previousReportExists: z.boolean(),
  }),
  client: z.object({
    name: z.string().min(1),
    logoPath: z.string().nullable(),
    primaryColor: z.string().nullable(),
    website: z.string().nullable(),
  }),
  platforms: z.array(
    z.object({
      key: z.string().min(1),
      name: z.string().min(1),
      slug: z.string().min(1),
      category: z.string().min(1),
      sortOrder: z.number().int(),
      metrics: z.array(metricSchema),
    }),
  ),
  leadSources: z.array(
    z.object({
      key: z.string().min(1),
      name: z.string().min(1),
      slug: z.string().min(1),
      valueType: z.enum(["integer", "number", "decimal", "percentage", "currency"]).optional(),
      performanceDirection: z.enum([
        "higher_is_better",
        "lower_is_better",
        "neutral",
      ]).optional(),
      comparisonMode: z.enum(["percentage", "absolute", "none"]).optional(),
      decimalPlaces: z.number().int().min(0).max(6).optional(),
      sortOrder: z.number().int(),
      currentValue: nullableValueSchema.optional(),
      previousValue: nullableValueSchema.optional(),
      metrics: z.array(metricSchema).optional(),
    }),
  ),
}).superRefine((payload, context) => {
  if (payload.report.previousReportExists) return;

  payload.platforms.forEach((platform, platformIndex) => {
    platform.metrics.forEach((metric, metricIndex) => {
      if (metric.previousValue !== null) {
        context.addIssue({
          code: "custom",
          message: "O payload público não pode incluir valores anteriores sem um período anterior permitido.",
          path: ["platforms", platformIndex, "metrics", metricIndex, "previousValue"],
        });
      }
    });
  });

  payload.leadSources.forEach((source, sourceIndex) => {
    if (source.previousValue != null) {
      context.addIssue({
        code: "custom",
        message: "O payload público não pode incluir valores anteriores sem um período anterior permitido.",
        path: ["leadSources", sourceIndex, "previousValue"],
      });
    }
    source.metrics?.forEach((metric, metricIndex) => {
      if (metric.previousValue !== null) {
        context.addIssue({
          code: "custom",
          message: "O payload público não pode incluir valores anteriores sem um período anterior permitido.",
          path: ["leadSources", sourceIndex, "metrics", metricIndex, "previousValue"],
        });
      }
    });
  });
});

export function parsePublicReportPayload(payload: unknown): ReportDashboardSource | null {
  const parsed = publicReportPayloadSchema.safeParse(payload);
  return parsed.success ? parsed.data : null;
}
