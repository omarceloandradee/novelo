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

function hasUniqueValues(values: readonly string[]) {
  return new Set(values).size === values.length;
}

const nonEmptyStringSchema = z.string().trim().min(1);
const nullableNumberSchema = z.number().finite().nullable();
const metricValueTypeSchema = z.enum([
  "integer",
  "number",
  "decimal",
  "percentage",
  "currency",
]);
const performanceDirectionSchema = z.enum([
  "higher_is_better",
  "lower_is_better",
  "neutral",
]);
const comparisonModeSchema = z.enum(["percentage", "absolute", "none"]);
const storagePathSchema = nonEmptyStringSchema.refine(
  (value) => !value.startsWith("/") && !/^[a-z][a-z\d+.-]*:/i.test(value),
  "A logo deve ser armazenada como um path do Storage, n\u00e3o como URL.",
);

export const consolidatedPublishedPeriodSchema = z
  .string()
  .refine(isValidCalendarDate, "Use uma data v\u00e1lida no formato YYYY-MM-DD.")
  .refine(
    (value) => value.endsWith("-01"),
    "Os per\u00edodos do relat\u00f3rio devem iniciar no primeiro dia do m\u00eas.",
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
    valueType: metricValueTypeSchema,
    performanceDirection: performanceDirectionSchema,
    comparisonMode: comparisonModeSchema,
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
      message: "As m\u00e9tricas de uma plataforma devem ter chaves \u00fanicas.",
      path: ["metrics"],
    });
  });

/** V1 keeps the historical flat lead-source representation. */
export const consolidatedPublishedLeadSourceV1Schema = z
  .object({
    key: nonEmptyStringSchema,
    name: nonEmptyStringSchema,
    slug: nonEmptyStringSchema,
    sortOrder: z.number().int(),
    currentValue: nullableNumberSchema,
    previousValue: nullableNumberSchema,
    valueType: metricValueTypeSchema.optional(),
    performanceDirection: performanceDirectionSchema.optional(),
    comparisonMode: comparisonModeSchema.optional(),
    decimalPlaces: z.number().int().min(0).max(6).optional(),
  })
  .strict();

/** V2 stores each lead-source group with its own strictly validated metrics. */
export const consolidatedPublishedLeadSourceV2Schema = z
  .object({
    key: nonEmptyStringSchema,
    name: nonEmptyStringSchema,
    slug: nonEmptyStringSchema,
    sortOrder: z.number().int(),
    metrics: z.array(consolidatedPublishedMetricSchema),
  })
  .strict()
  .superRefine((leadSource, context) => {
    if (!hasUniqueKeys(leadSource.metrics)) {
      context.addIssue({
        code: "custom",
        message: "As m\u00e9tricas de uma origem devem ter chaves \u00fanicas.",
        path: ["metrics"],
      });
    }

    if (!hasUniqueValues(leadSource.metrics.map((metric) => metric.slug))) {
      context.addIssue({
        code: "custom",
        message: "As m\u00e9tricas de uma origem devem ter slugs \u00fanicos.",
        path: ["metrics"],
      });
    }
  });

/** Legacy export retained for callers that use the original flat V1 shape. */
export const consolidatedPublishedLeadSourceSchema =
  consolidatedPublishedLeadSourceV1Schema;

type PublishedReportRefinementShape = {
  periodStart: string;
  previousPeriodStart: string;
  previousReportExists: boolean;
  platforms: { key: string; metrics: { previousValue: number | null }[] }[];
  leadSources: (
    | { key: string; previousValue: number | null }
    | { key: string; metrics: { previousValue: number | null }[] }
  )[];
};

function validatePublishedReport(
  report: PublishedReportRefinementShape,
  context: z.RefinementCtx,
) {
  if (report.previousPeriodStart !== getPreviousReportPeriod(report.periodStart)) {
    context.addIssue({
      code: "custom",
      message:
        "O per\u00edodo anterior deve ser o m\u00eas-calend\u00e1rio imediatamente anterior.",
      path: ["previousPeriodStart"],
    });
  }

  if (!hasUniqueKeys(report.platforms)) {
    context.addIssue({
      code: "custom",
      message: "As plataformas de um relat\u00f3rio devem ter chaves \u00fanicas.",
      path: ["platforms"],
    });
  }

  if (!hasUniqueKeys(report.leadSources)) {
    context.addIssue({
      code: "custom",
      message: "As fontes de lead de um relat\u00f3rio devem ter chaves \u00fanicas.",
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
            "N\u00e3o inclua valores anteriores quando n\u00e3o houver per\u00edodo anterior permitido.",
          path: ["platforms", platformIndex, "metrics", metricIndex, "previousValue"],
        });
      }
    });
  });

  report.leadSources.forEach((leadSource, leadSourceIndex) => {
    if ("metrics" in leadSource) {
      leadSource.metrics.forEach((metric, metricIndex) => {
        if (metric.previousValue !== null) {
          context.addIssue({
            code: "custom",
            message:
              "N\u00e3o inclua valores anteriores quando n\u00e3o houver per\u00edodo anterior permitido.",
            path: [
              "leadSources",
              leadSourceIndex,
              "metrics",
              metricIndex,
              "previousValue",
            ],
          });
        }
      });
    } else if (leadSource.previousValue !== null) {
      context.addIssue({
        code: "custom",
        message:
          "N\u00e3o inclua valores anteriores quando n\u00e3o houver per\u00edodo anterior permitido.",
        path: ["leadSources", leadSourceIndex, "previousValue"],
      });
    }
  });
}

const publishedReportBaseShape = {
  periodStart: consolidatedPublishedPeriodSchema,
  previousPeriodStart: consolidatedPublishedPeriodSchema,
  previousReportExists: z.boolean(),
  client: consolidatedPublishedClientSnapshotSchema,
  platforms: z.array(consolidatedPublishedPlatformSchema),
};

export const consolidatedPublishedReportV1Schema = z
  .object({
    ...publishedReportBaseShape,
    leadSources: z.array(consolidatedPublishedLeadSourceV1Schema),
  })
  .strict()
  .superRefine(validatePublishedReport);

export const consolidatedPublishedReportV2Schema = z
  .object({
    ...publishedReportBaseShape,
    leadSources: z.array(consolidatedPublishedLeadSourceV2Schema),
  })
  .strict()
  .superRefine(validatePublishedReport);

/** Legacy export retained for callers that validate the original flat V1 report. */
export const consolidatedPublishedReportSchema = consolidatedPublishedReportV1Schema;

const periodRangeSchema = z
  .object({
    start: consolidatedPublishedPeriodSchema,
    end: consolidatedPublishedPeriodSchema,
  })
  .strict()
  .refine((range) => range.start <= range.end, {
    message: "O in\u00edcio do intervalo deve ser anterior ou igual ao fim.",
    path: ["end"],
  });

type PublishedPayloadRefinementShape = {
  periodRange: { start: string; end: string };
  includedPeriods: string[];
  reports: { periodStart: string }[];
};

function validatePublishedPayload(
  payload: PublishedPayloadRefinementShape,
  context: z.RefinementCtx,
) {
  const includedPeriodSet = new Set(payload.includedPeriods);
  const reportPeriods = payload.reports.map((report) => report.periodStart);
  const reportPeriodSet = new Set(reportPeriods);

  if (includedPeriodSet.size !== payload.includedPeriods.length) {
    context.addIssue({
      code: "custom",
      message: "Os per\u00edodos inclu\u00eddos devem ser \u00fanicos.",
      path: ["includedPeriods"],
    });
  }

  if (!isAscending(payload.includedPeriods)) {
    context.addIssue({
      code: "custom",
      message: "Os per\u00edodos inclu\u00eddos devem estar em ordem cronol\u00f3gica crescente.",
      path: ["includedPeriods"],
    });
  }

  if (payload.includedPeriods[0] !== payload.periodRange.start) {
    context.addIssue({
      code: "custom",
      message:
        "O primeiro per\u00edodo inclu\u00eddo deve coincidir com o in\u00edcio do intervalo.",
      path: ["includedPeriods", 0],
    });
  }

  if (payload.includedPeriods.at(-1) !== payload.periodRange.end) {
    context.addIssue({
      code: "custom",
      message:
        "O \u00faltimo per\u00edodo inclu\u00eddo deve coincidir com o fim do intervalo.",
      path: ["includedPeriods", payload.includedPeriods.length - 1],
    });
  }

  payload.includedPeriods.forEach((period, index) => {
    if (period < payload.periodRange.start || period > payload.periodRange.end) {
      context.addIssue({
        code: "custom",
        message: "O per\u00edodo inclu\u00eddo deve estar dentro do intervalo informado.",
        path: ["includedPeriods", index],
      });
    }
  });

  if (payload.reports.length !== payload.includedPeriods.length) {
    context.addIssue({
      code: "custom",
      message:
        "A quantidade de relat\u00f3rios deve corresponder \u00e0 quantidade de per\u00edodos inclu\u00eddos.",
      path: ["reports"],
    });
  }

  if (reportPeriodSet.size !== reportPeriods.length) {
    context.addIssue({
      code: "custom",
      message: "Cada relat\u00f3rio deve representar um per\u00edodo \u00fanico.",
      path: ["reports"],
    });
  }

  if (!isAscending(reportPeriods)) {
    context.addIssue({
      code: "custom",
      message: "Os relat\u00f3rios devem estar em ordem cronol\u00f3gica crescente.",
      path: ["reports"],
    });
  }

  if (
    reportPeriodSet.size !== includedPeriodSet.size ||
    [...reportPeriodSet].some((period) => !includedPeriodSet.has(period))
  ) {
    context.addIssue({
      code: "custom",
      message:
        "Os relat\u00f3rios devem corresponder exatamente aos per\u00edodos inclu\u00eddos.",
      path: ["reports"],
    });
  }
}

const publishedPayloadBaseShape = {
  title: z.string().trim().min(1).max(160),
  client: consolidatedPublishedClientSnapshotSchema,
  periodRange: periodRangeSchema,
  includedPeriods: z.array(consolidatedPublishedPeriodSchema).min(2),
};

export const consolidatedPublishedPayloadV1Schema = z
  .object({
    ...publishedPayloadBaseShape,
    version: z.literal(1),
    reports: z.array(consolidatedPublishedReportV1Schema),
  })
  .strict()
  .superRefine(validatePublishedPayload);

export const consolidatedPublishedPayloadV2Schema = z
  .object({
    ...publishedPayloadBaseShape,
    version: z.literal(2),
    reports: z.array(consolidatedPublishedReportV2Schema),
  })
  .strict()
  .superRefine(validatePublishedPayload);

export const consolidatedPublishedPayloadSchema = z.union([
  consolidatedPublishedPayloadV1Schema,
  consolidatedPublishedPayloadV2Schema,
]);

export function parseConsolidatedPublishedPayload(
  value: unknown,
): ConsolidatedPublishedPayload | null {
  const parsed = consolidatedPublishedPayloadSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
