import { z } from "zod";

export const uuidSchema = z.uuid("Identificador inválido.");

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

export const clientFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe um nome com pelo menos 2 caracteres.")
    .max(120, "O nome deve ter no máximo 120 caracteres."),
  website: z
    .union([
      z.literal(""),
      z
        .url("Informe uma URL válida, incluindo https:// ou http://.")
        .refine((value) => ["http:", "https:"].includes(new URL(value).protocol), {
          message: "O site deve utilizar http:// ou https://.",
        }),
    ])
    .transform((value) => value || null),
  primaryColor: z
    .union([
      z.literal(""),
      z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Informe uma cor hexadecimal válida."),
    ])
    .transform((value) => value || null),
  isActive: z.boolean(),
  platformIds: z.array(uuidSchema).max(100, "Seleção de plataformas inválida."),
});

export const leadSourceFormSchema = z.object({
  clientId: uuidSchema,
  name: z
    .string()
    .trim()
    .min(2, "Informe um nome com pelo menos 2 caracteres.")
    .max(80, "O nome deve ter no máximo 80 caracteres."),
});

export const leadSourceMetricFormSchema = z.object({
  clientLeadSourceId: uuidSchema,
  name: z
    .string()
    .trim()
    .min(2, "Informe um nome com pelo menos 2 caracteres.")
    .max(80, "O nome deve ter no máximo 80 caracteres."),
  valueType: metricValueTypeSchema.default("integer"),
  performanceDirection: performanceDirectionSchema.default("higher_is_better"),
  comparisonMode: comparisonModeSchema.default("percentage"),
  decimalPlaces: z.coerce
    .number()
    .int("Informe um número inteiro de casas decimais.")
    .min(0, "Use no mínimo 0 casas decimais.")
    .max(6, "Use no máximo 6 casas decimais.")
    .default(0),
});

export type ClientFormInput = z.input<typeof clientFormSchema>;
export type ClientFormValues = z.output<typeof clientFormSchema>;
