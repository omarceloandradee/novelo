"use client";

import { FilterX } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { reportStatusLabels } from "@/lib/reports/format";
import type { ReportFilters, ReportStatus } from "@/types/report";

type ReportsFiltersProps = {
  clients: { id: string; name: string }[];
  years: number[];
  filters: ReportFilters;
};

export function ReportsFilters({
  clients,
  years,
  filters,
}: ReportsFiltersProps) {
  const router = useRouter();

  function updateFilter(key: "clientId" | "year" | "status", value: string) {
    const params = new URLSearchParams();
    const next = {
      clientId: filters.clientId,
      year: filters.year?.toString(),
      status: filters.status,
      [key]: value === "all" ? undefined : value,
    };

    if (next.clientId) params.set("clientId", next.clientId);
    if (next.year) params.set("year", next.year);
    if (next.status) params.set("status", next.status);
    router.push(`/relatorios${params.size ? `?${params.toString()}` : ""}`);
  }

  const hasFilters = Boolean(filters.clientId || filters.year || filters.status);

  return (
    <div className="grid gap-3 rounded-xl bg-surface-soft p-4 sm:grid-cols-2 xl:grid-cols-[1.5fr_0.7fr_0.8fr_auto] xl:items-end">
        <div className="space-y-2">
          <Label htmlFor="reports-client-filter">Cliente</Label>
          <Select
            value={filters.clientId ?? "all"}
            onValueChange={(value) => updateFilter("clientId", value)}
          >
            <SelectTrigger id="reports-client-filter" className="w-full">
              <SelectValue placeholder="Todos os clientes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os clientes</SelectItem>
              {clients.map((client) => (
                <SelectItem key={client.id} value={client.id}>
                  {client.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="reports-year-filter">Ano</Label>
          <Select
            value={filters.year?.toString() ?? "all"}
            onValueChange={(value) => updateFilter("year", value)}
          >
            <SelectTrigger id="reports-year-filter" className="w-full">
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

        <div className="space-y-2">
          <Label htmlFor="reports-status-filter">Status</Label>
          <Select
            value={filters.status ?? "all"}
            onValueChange={(value) => updateFilter("status", value)}
          >
            <SelectTrigger id="reports-status-filter" className="w-full">
              <SelectValue placeholder="Todos os status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os status</SelectItem>
              {(Object.entries(reportStatusLabels) as [ReportStatus, string][]).map(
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
          onClick={() => router.push("/relatorios")}
        >
          <FilterX aria-hidden="true" />
          Limpar
        </Button>
    </div>
  );
}
