import { z } from "zod";

import { uuidSchema } from "@/lib/validations/client";

export const metricValueTypeSchema = z.enum([
  "integer",
  "number",
  "decimal",
  "percentage",
  "currency",
]);

export const performanceDirectionSchema = z.enum([
  "higher_is_better",
  "lower_is_better",
  "neutral",
]);

export const comparisonModeSchema = z.enum(["percentage", "absolute", "none"]);

export const metricFormSchema = z.object({
  clientId: uuidSchema,
  clientPlatformId: uuidSchema,
  name: z
    .string()
    .trim()
    .min(2, "Informe um nome com pelo menos 2 caracteres.")
    .max(100, "O nome deve ter no máximo 100 caracteres."),
  valueType: metricValueTypeSchema,
  performanceDirection: performanceDirectionSchema,
  comparisonMode: comparisonModeSchema,
  decimalPlaces: z.coerce
    .number()
    .int("Informe um número inteiro de casas decimais.")
    .min(0, "Use no mínimo 0 casas decimais.")
    .max(6, "Use no máximo 6 casas decimais."),
});

