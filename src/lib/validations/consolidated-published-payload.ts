import { z } from "zod";

import { getPreviousReportPeriod } from "@/lib/reports/format";
import type { ConsolidatedPublishedPayload } from "@/types/consolidated-report";

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;
const primaryColorPattern = /^#[0-9a-f]{6}$/i;

function isValidCalendarDate(value: string) {
  if (!isoDatePattern.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [
    31,
    isLeapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ][month - 1];

  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth;
}

function isAscending(values: readonly string[]) {
  return values.every((value, index) => index === 0 || values[index - 1] < value);
}

function hasUniqueKeys(values: readonly { key: string }[]) {
  return new Set(values.map((value) => value.key)).size === values.length;
}

const nonEmptyStringSchema = z.string().trim().min(1);
const nullableNumberSchema = z.number().finite().nullable();
const storagePathSchema = nonEmptyStringSchema.refine(
  (value) => !value.startsWith("/") && !/^[a-z][a-z\d+.-]*:/i.test(value),
  "A logo deve ser armazenada como um path do Storage, nÃ£o como URL.",
);

export const consolidatedPublishedPeriodSchema = z
  .string()
  .refine(isValidCalendarDate, "Use uma data vÃ¡lida no formato YYYY-MM-DD.")
  .refine(
    (value) => value.endsWith("-01"),
    "Os perÃ­odos do relatÃ³rio devem iniciar no primeiro dia do mÃªs.",
  );

export const consolidatedPublishedClientSnapshotSchema = z
  .object({
    name: nonEmptyStringSchema,
    logoPath: storagePathSchema.nullable(),
    primaryColor: z.string().regex(primaryColorPattern).nullable(),
    website: nonEmptyStringSchema.nullable(),
  })
  .strict();

export const consolidatedPublishedMetricSchema = z
  .object({
    key: nonEmptyStringSchema,
    name: nonEmptyStringSchema,
    slug: nonEmptyStringSchema,
    valueType: z.enum(["integer", "number", "decimal", "percentage", "currency"]),
    performanceDirection: z.enum([
      "higher_is_better",
      "lower_is_better",
      "neutral",
    ]),
    comparisonMode: z.enum(["percentage", "absolute", "none"]),
    decimalPlaces: z.number().int().min(0).max(6),
    sortOrder: z.number().int(),
    currentValue: nullableNumberSchema,
    previousValue: nullableNumberSchema,
  })
  .strict();

export const consolidatedPublishedPlatformSchema = z
  .object({
    key: nonEmptyStringSchema,
    name: nonEmptyStringSchema,
    slug: nonEmptyStringSchema,
    category: nonEmptyStringSchema,
    sortOrder: z.number().int(),
    metrics: z.array(consolidatedPublishedMetricSchema),
  })
  .strict()
  .superRefine((platform, context) => {
    if (hasUniqueKeys(platform.metrics)) return;

    context.addIssue({
      code: "custom",
      message: "As mÃ©tricas de uma plataforma devem ter chaves Ãºnicas.",
      path: ["metrics"],
    });
  });

export const consolidatedPublishedLeadSourceSchema = z
  .object({
    key: nonEmptyStringSchema,
    name: nonEmptyStringSchema,
    slug: nonEmptyStringSchema,
    sortOrder: z.number().int(),
    currentValue: nullableNumberSchema,
    previousValue: nullableNumberSchema,
  })
  .strict();

export const consolidatedPublishedReportSchema = z
  .object({
    periodStart: consolidatedPublishedPeriodSchema,
    previousPeriodStart: consolidatedPublishedPeriodSchema,
    previousReportExists: z.boolean(),
    client: consolidatedPublishedClientSnapshotSchema,
    platforms: z.array(consolidatedPublishedPlatformSchema),
    leadSources: z.array(consolidatedPublishedLeadSourceSchema),
  })
  .strict()
  .superRefine((report, context) => {
    if (report.previousPeriodStart !== getPreviousReportPeriod(report.periodStart)) {
      context.addIssue({
        code: "custom",
        message: "O perÃ­odo anterior deve ser o mÃªs-calendÃ¡rio imediatamente anterior.",
        path: ["previousPeriodStart"],
      });
    }

    if (!hasUniqueKeys(report.platforms)) {
      context.addIssue({
        code: "custom",
        message: "As plataformas de um relatÃ³rio devem ter chaves Ãºnicas.",
        path: ["platforms"],
      });
    }

    if (!hasUniqueKeys(report.leadSources)) {
      context.addIssue({
        code: "custom",
        message: "As fontes de lead de um relatÃ³rio devem ter chaves Ãºnicas.",
        path: ["leadSources"],
      });
    }

    if (report.previousReportExists) return;

    report.platforms.forEach((platform, platformIndex) => {
      platform.metrics.forEach((metric, metricIndex) => {
        if (metric.previousValue !== null) {
          context.addIssue({
            code: "custom",
            message:
              "NÃ£o inclua valores anteriores quando nÃ£o houver perÃ­odo anterior permitido.",
            path: ["platforms", platformIndex, "metrics", metricIndex, "previousValue"],
          });
        }
      });
    });

    report.leadSources.forEach((leadSource, leadSourceIndex) => {
      if (leadSource.previousValue !== null) {
        context.addIssue({
          code: "custom",
          message:
            "NÃ£o inclua valores anteriores quando nÃ£o houver perÃ­odo anterior permitido.",
          path: ["leadSources", leadSourceIndex, "previousValue"],
        });
      }
    });
  });

const periodRangeSchema = z
  .object({
    start: consolidatedPublishedPeriodSchema,
    end: consolidatedPublishedPeriodSchema,
  })
  .strict()
  .refine((range) => range.start <= range.end, {
    message: "O inÃ­cio do intervalo deve ser anterior ou igual ao fim.",
    path: ["end"],
  });

export const consolidatedPublishedPayloadSchema = z
  .object({
    version: z.union([z.literal(1), z.literal(2)]),
    title: z.string().trim().min(1).max(160),
    client: consolidatedPublishedClientSnapshotSchema,
    periodRange: periodRangeSchema,
    includedPeriods: z.array(consolidatedPublishedPeriodSchema).min(2),
    reports: z.array(consolidatedPublishedReportSchema),
  })
  .strict()
  .superRefine((payload, context) => {
    const includedPeriodSet = new Set(payload.includedPeriods);
    const reportPeriods = payload.reports.map((report) => report.periodStart);
    const reportPeriodSet = new Set(reportPeriods);

    if (includedPeriodSet.size !== payload.includedPeriods.length) {
      context.addIssue({
        code: "custom",
        message: "Os períodos incluídos devem ser únicos.",
        path: ["includedPeriods"],
      });
    }

    if (!isAscending(payload.includedPeriods)) {
      context.addIssue({
        code: "custom",
        message: "Os períodos incluídos devem estar em ordem cronológica crescente.",
        path: ["includedPeriods"],
      });
    }

    if (payload.includedPeriods[0] !== payload.periodRange.start) {
      context.addIssue({
        code: "custom",
        message: "O primeiro período incluído deve coincidir com o início do intervalo.",
        path: ["includedPeriods", 0],
      });
    }

    if (payload.includedPeriods.at(-1) !== payload.periodRange.end) {
      context.addIssue({
        code: "custom",
        message: "O último período incluído deve coincidir com o fim do intervalo.",
        path: ["includedPeriods", payload.includedPeriods.length - 1],
      });
    }

    payload.includedPeriods.forEach((period, index) => {
      if (period < payload.periodRange.start || period > payload.periodRange.end) {
        context.addIssue({
          code: "custom",
          message: "O período incluído deve estar dentro do intervalo informado.",
          path: ["includedPeriods", index],
        });
      }
    });

    if (payload.reports.length !== payload.includedPeriods.length) {
      context.addIssue({
        code: "custom",
        message: "A quantidade de relatórios deve corresponder à quantidade de períodos incluídos.",
        path: ["reports"],
      });
    }

    if (reportPeriodSet.size !== reportPeriods.length) {
      context.addIssue({
        code: "custom",
        message: "Cada relatório deve representar um período único.",
        path: ["reports"],
      });
    }

    if (!isAscending(reportPeriods)) {
      context.addIssue({
        code: "custom",
        message: "Os relatórios devem estar em ordem cronológica crescente.",
        path: ["reports"],
      });
    }

    if (
      reportPeriodSet.size !== includedPeriodSet.size ||
      [...reportPeriodSet].some((period) => !includedPeriodSet.has(period))
    ) {
      context.addIssue({
        code: "custom",
        message: "Os relatórios devem corresponder exatamente aos períodos incluídos.",
        path: ["reports"],
      });
    }
  });

export const consolidatedPublishedPayloadV1Schema = consolidatedPublishedPayloadSchema;

export function parseConsolidatedPublishedPayload(
  value: unknown,
): ConsolidatedPublishedPayload | null {
  const parsed = consolidatedPublishedPayloadSchema.safeParse(value);
  return parsed.success ? (parsed.data as ConsolidatedPublishedPayload) : null;
}
