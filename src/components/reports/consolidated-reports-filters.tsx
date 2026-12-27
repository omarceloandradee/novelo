"use client";

import { FilterX } from "lucide-react";
import { useRouter } from "next/navigation";

import { ClientCombobox } from "@/components/shared/client-combobox";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { consolidatedReportStatusLabels } from "@/lib/reports/format";
import type {
  ConsolidatedReportFilters,
  ConsolidatedReportStatus,
} from "@/types/consolidated-report";

type ConsolidatedReportsFiltersProps = {
  clients: { id: string; name: string }[];
  years: number[];
  filters: ConsolidatedReportFilters;
};

export function ConsolidatedReportsFilters({
  clients,
  years,
  filters,
}: ConsolidatedReportsFiltersProps) {
  const router = useRouter();

  function updateFilter(
    key: "clientId" | "year" | "status",
    value: string | undefined,
  ) {
    const params = new URLSearchParams({ tipo: "consolidados" });
    const next = {
      clientId: filters.clientId,
      year: filters.year?.toString(),
      status: filters.status,
      [key]: value === "all" || value === undefined ? undefined : value,
    };

    if (next.clientId) params.set("clientId", next.clientId);
    if (next.year) params.set("year", next.year);
    if (next.status) params.set("status", next.status);
    router.push(`/relatorios?${params.toString()}`);
  }

  const hasFilters = Boolean(filters.clientId || filters.year || filters.status);

  return (
    <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-[1.5fr_0.7fr_0.8fr_auto] xl:items-end">
      <div className="space-y-3">
        <Label htmlFor="consolidated-client-filter">Cliente</Label>
        <ClientCombobox
          id="consolidated-client-filter"
          label="Cliente"
          clients={clients}
          value={filters.clientId}
          onValueChange={(value) => updateFilter("clientId", value)}
        />
      </div>

      <div className="space-y-3">
        <Label htmlFor="consolidated-year-filter">Ano de referência</Label>
        <Select
          value={filters.year?.toString() ?? "all"}
          onValueChange={(value) => updateFilter("year", value)}
        >
          <SelectTrigger id="consolidated-year-filter" className="w-full">
            <SelectValue placeholder="Todos os anos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os anos</SelectItem>
            {years.map((year) => (
              <SelectItem key={year} value={year.toString()}>
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-3">
        <Label htmlFor="consolidated-status-filter">Status</Label>
        <Select
          value={filters.status ?? "all"}
          onValueChange={(value) => updateFilter("status", value)}
        >
          <SelectTrigger id="consolidated-status-filter" className="w-full">
            <SelectValue placeholder="Todos os status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            {(Object.entries(consolidatedReportStatusLabels) as [ConsolidatedReportStatus, string][]).map(
              ([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ),
            )}
          </SelectContent>
        </Select>
      </div>

      <Button
        type="button"
        variant="outline"
        disabled={!hasFilters}
        onClick={() => router.push("/relatorios?tipo=consolidados")}
      >
        <FilterX aria-hidden="true" />
        Limpar
      </Button>
    </div>
  );
}
