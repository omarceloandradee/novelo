"use client";

import { Check, Laptop, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useState, useTransition } from "react";

import { saveThemePreferenceAction } from "@/app/(dashboard)/configuracoes/actions";
import { AppSurface, IconBox } from "@/components/shared/product-ui";
import { cn } from "@/lib/utils";
import type { ThemePreference } from "@/types/database";

const themeOptions = [
  { value: "light", label: "Claro", description: "Tema claro do Novelo", icon: Sun },
  { value: "dark", label: "Escuro", description: "Tema escuro do Novelo", icon: Moon },
  { value: "system", label: "Sistema", description: "Usa a configuração do dispositivo", icon: Laptop },
] as const;

export function AppearanceSettings({ preference }: { preference: ThemePreference }) {
  const { setTheme } = useTheme();
  const [selectedTheme, setSelectedTheme] = useState<ThemePreference>(preference);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function selectTheme(theme: ThemePreference) {
    setSelectedTheme(theme);
    setTheme(theme);
    setMessage(null);

    startTransition(async () => {
      const result = await saveThemePreferenceAction(theme);
      if (!result.success) {
        setMessage(result.message ?? "Não foi possível salvar a preferência.");
      }
    });
  }

  return (
    <AppSurface className="p-6 sm:p-7">
      <div className="flex items-start gap-3">
        <IconBox icon={Sun} />
        <div>
          <h2 className="font-heading text-xl font-semibold tracking-[-0.025em]">Aparência</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Escolha como o Novelo acompanha você durante o trabalho.
          </p>
        </div>
      </div>

      <div className="mt-7 grid gap-3" aria-busy={isPending}>
        {themeOptions.map((option) => {
          const Icon = option.icon;
          const selected = selectedTheme === option.value;

          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => selectTheme(option.value)}
              className={cn(
                "flex items-center gap-3 rounded-2xl p-4 text-left transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                selected
                  ? "bg-primary/10 ring-1 ring-primary/25"
                  : "bg-surface-soft hover:-translate-y-px hover:bg-secondary",
              )}
            >
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-xl",
                  selected ? "bg-primary text-white" : "bg-card text-primary shadow-surface dark:text-white",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{option.label}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {option.description}
                </span>
              </span>
              {selected ? <Check className="size-5 text-primary dark:text-white" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>

      {message ? <p className="mt-5 text-sm text-destructive" role="alert">{message}</p> : null}
    </AppSurface>
  );
}
