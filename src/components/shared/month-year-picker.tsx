"use client";

import { useState } from "react";
import type { FocusEventHandler, Ref } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
} from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";

import { ActionButton } from "@/components/shared/action-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DASHBOARD_MONTHS,
  MAX_DASHBOARD_YEAR,
  MIN_DASHBOARD_YEAR,
  formatDashboardPeriod,
  type DashboardPeriod,
} from "@/lib/dashboard/period-selection";
import styles from "./month-year-picker.module.css";

type MonthYearPickerProps = {
  value: DashboardPeriod;
  currentPeriod: DashboardPeriod;
  onApply: (period: DashboardPeriod) => void;
  minYear?: number;
  maxYear?: number;
  triggerVariant?: "dashboard" | "field";
  triggerId?: string;
  triggerRef?: Ref<HTMLButtonElement>;
  onTriggerBlur?: FocusEventHandler<HTMLButtonElement>;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  isPending?: boolean;
};

function parseDraftYear(value: string, minYear: number, maxYear: number) {
  if (!/^\d{4}$/.test(value)) return null;

  const year = Number(value);
  return year >= minYear && year <= maxYear ? year : null;
}

export function MonthYearPicker({
  value,
  currentPeriod,
  onApply,
  minYear = MIN_DASHBOARD_YEAR,
  maxYear = MAX_DASHBOARD_YEAR,
  triggerVariant = "dashboard",
  triggerId,
  triggerRef,
  onTriggerBlur,
  disabled = false,
  invalid = false,
  describedBy,
  isPending = false,
}: MonthYearPickerProps) {
  const [open, setOpen] = useState(false);
  const [draftMonth, setDraftMonth] = useState(value.month);
  const [draftYear, setDraftYear] = useState(String(value.year));
  const parsedYear = parseDraftYear(draftYear, minYear, maxYear);
  const isField = triggerVariant === "field";
  const yearInputId = `${triggerId ?? "dashboard-period"}-year`;

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setDraftMonth(value.month);
      setDraftYear(String(value.year));
    }

    setOpen(nextOpen);
  }

  function changeYear(offset: number) {
    if (parsedYear === null) return;

    const nextYear = parsedYear + offset;
    if (nextYear < minYear || nextYear > maxYear) return;

    setDraftYear(String(nextYear));
  }

  function applyPeriod() {
    if (parsedYear === null || disabled || isPending) return;

    setOpen(false);
    onApply({ month: draftMonth, year: parsedYear });
  }

  const triggerClassName = isField
    ? "h-11 w-full justify-between rounded-lg border-input bg-card px-3.5 text-left font-normal text-foreground shadow-none hover:bg-accent hover:text-foreground"
    : "h-11 gap-2 rounded-xl px-4 text-primary-foreground hover:bg-primary-hover focus-visible:outline-primary-foreground";
  const triggerLabel = isField
    ? `Mês de referência: ${formatDashboardPeriod(value)}. Abrir seletor de mês e ano`
    : `Período selecionado: ${formatDashboardPeriod(value)}. Abrir seletor de mês e ano`;

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger asChild>
        <Button
          ref={triggerRef}
          id={triggerId}
          type="button"
          variant={isField ? "outline" : "default"}
          className={triggerClassName}
          disabled={disabled}
          aria-label={triggerLabel}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-busy={isPending || undefined}
          onBlur={onTriggerBlur}
        >
          {isPending ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <CalendarDays className="size-4" aria-hidden="true" />
          )}
          <span className={isField ? "min-w-0 flex-1 text-left" : undefined}>
            {formatDashboardPeriod(value)}
          </span>
          <ChevronDown
            className={`size-4 origin-center transition-transform duration-200 motion-reduce:transition-none ${
              open ? "rotate-180" : "rotate-0"
            }`}
            aria-hidden="true"
          />
        </Button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align={isField ? "start" : "end"}
          sideOffset={8}
          aria-label={isField ? "Selecionar mês de referência" : "Selecionar período do dashboard"}
          className="z-50 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-elevated outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="font-heading text-sm font-semibold">Escolha o período</p>
            <div className="flex items-center gap-1">
              <ActionButton
                type="button"
                aria-label="Ano anterior"
                onClick={() => changeYear(-1)}
                disabled={parsedYear === null || parsedYear <= minYear}
              >
                <ChevronLeft aria-hidden="true" />
              </ActionButton>
              <label className="sr-only" htmlFor={yearInputId}>
                Ano selecionado
              </label>
              <Input
                id={yearInputId}
                type="number"
                min={minYear}
                max={maxYear}
                step={1}
                inputMode="numeric"
                value={draftYear}
                onChange={(event) => setDraftYear(event.target.value)}
                aria-invalid={parsedYear === null}
                className={`${styles.yearInput} h-9 w-24 rounded-lg px-2 text-center font-semibold tabular-nums`}
              />
              <ActionButton
                type="button"
                aria-label="Próximo ano"
                onClick={() => changeYear(1)}
                disabled={parsedYear === null || parsedYear >= maxYear}
              >
                <ChevronRight aria-hidden="true" />
              </ActionButton>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2" role="group" aria-label="Escolher mês">
            {DASHBOARD_MONTHS.map((month, index) => {
              const monthNumber = index + 1;
              const isSelected = draftMonth === monthNumber && parsedYear !== null;

              return (
                <Button
                  key={month}
                  type="button"
                  variant={isSelected ? "default" : "secondary"}
                  aria-pressed={draftMonth === monthNumber}
                  aria-label={`Selecionar ${month} de ${parsedYear ?? draftYear}`}
                  onClick={() => setDraftMonth(monthNumber)}
                  className={
                    isSelected
                      ? "h-9 rounded-lg text-primary-foreground"
                      : "h-9 rounded-lg"
                  }
                >
                  <span className="sm:hidden">{month.slice(0, 3)}</span>
                  <span className="hidden sm:inline">{month}</span>
                </Button>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="rounded-lg duration-200"
              onClick={() => {
                setDraftMonth(currentPeriod.month);
                setDraftYear(String(currentPeriod.year));
              }}
            >
              Mês atual
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={applyPeriod}
              disabled={parsedYear === null || disabled || isPending}
              className="rounded-lg text-primary-foreground"
            >
              {isPending ? "Aplicando…" : "Aplicar período"}
            </Button>
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
      <span className="sr-only" aria-live="polite">
        {isPending ? "Carregando os indicadores do período selecionado." : ""}
      </span>
    </PopoverPrimitive.Root>
  );
}
