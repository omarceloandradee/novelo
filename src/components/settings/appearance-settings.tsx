"use client";

import { Check, Laptop, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useState, useTransition } from "react";

import { saveThemePreferenceAction } from "@/app/(dashboard)/configuracoes/actions";
import { AppSurface, IconBox } from "@/components/shared/product-ui";
import type { ThemePreference } from "@/types/database";

const themeOptions = [
  { value: "light", label: "Claro", description: "Tema claro do Novelo", icon: Sun },
  { value: "dark", label: "Escuro", description: "Tema escuro do Novelo", icon: Moon },
  { value: "system", label: "Sistema", description: "Usa a configuração do dispositivo", icon: Laptop },
] as const;

export function AppearanceSettings({
  preference,
  readOnly = false,
}: {
  preference: ThemePreference;
  readOnly?: boolean;
}) {
  const { setTheme } = useTheme();
  const [selectedTheme, setSelectedTheme] = useState<ThemePreference>(preference);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function selectTheme(theme: ThemePreference) {
    setSelectedTheme(theme);
    setTheme(theme);
    setMessage(null);

    if (readOnly) return;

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
        <IconBox icon={Sun} tone="lime" />
        <div>
          <h2 className="font-heading text-xl font-semibold tracking-[-0.025em]">Aparência</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Escolha como o Novelo acompanha você durante o trabalho.
          </p>
        </div>
      </div>

      {readOnly ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Modo demonstração: escolha um tema. Essa preferência fica salva neste navegador.
        </p>
      ) : null}
      <div className="mt-7 grid gap-3" aria-busy={isPending}>
        {themeOptions.map((option) => {
          const Icon = option.icon;
          const selected = selectedTheme === option.value;

          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              data-selected={selected}
              onClick={() => selectTheme(option.value)}
              className="selection-tile client-platform-selection flex items-center gap-3 rounded-xl p-4 text-left"
            >
              <IconBox icon={Icon} tone={selected ? "lime" : "neutral"} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{option.label}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {option.description}
                </span>
              </span>
              {selected ? (
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground ring-1 ring-inset ring-chart-current-outline">
                  <Check className="size-3.5" aria-hidden="true" />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {message ? <p className="mt-5 text-sm text-destructive" role="alert">{message}</p> : null}
    </AppSurface>
  );
}
