import { z } from "zod";

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} deve ter no máximo ${max} caracteres.`)
    .transform((value) => value || null);

export const profileSettingsSchema = z.object({
  displayName: optionalText(120, "O nome"),
  jobTitle: optionalText(100, "O cargo"),
  removeAvatar: z.boolean(),
});

export const themePreferenceSchema = z.enum(["light", "dark", "system"]);

export const passwordSettingsSchema = z
  .object({
    currentPassword: z.string().min(1, "Informe sua senha atual."),
    password: z.string().min(12, "A senha deve ter pelo menos 12 caracteres."),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "As senhas não coincidem.",
    path: ["confirmPassword"],
  });
