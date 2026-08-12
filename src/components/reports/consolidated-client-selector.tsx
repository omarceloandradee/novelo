"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function ConsolidatedClientSelector({
  clients,
  value,
}: {
  clients: { id: string; name: string }[];
  value?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function handleValueChange(clientId: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (clientId) params.set("clientId", clientId);
    else params.delete("clientId");
    router.replace(`/relatorios/consolidados/novo?${params.toString()}`);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="consolidated-client">Cliente *</Label>
      <Select value={value} onValueChange={handleValueChange}>
        <SelectTrigger id="consolidated-client" className="w-full">
          <SelectValue placeholder="Selecione um cliente" />
        </SelectTrigger>
        <SelectContent>
          {clients.map((client) => (
            <SelectItem key={client.id} value={client.id}>
              {client.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
