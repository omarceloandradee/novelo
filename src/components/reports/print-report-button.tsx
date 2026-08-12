"use client";

import { Printer } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";

export function PrintReportButton({
  variant = "outline",
  printPath,
  label = "Exportar PDF",
}: {
  variant?: "default" | "outline" | "secondary" | "ghost";
  printPath?: string;
  label?: string;
}) {
  const router = useRouter();

  function handlePrint() {
    if (!printPath) {
      window.print();
      return;
    }

    const printUrl = new URL(printPath, window.location.origin);
    printUrl.searchParams.set(
      "returnTo",
      `${window.location.pathname}${window.location.search}`,
    );
    router.push(`${printUrl.pathname}${printUrl.search}`);
  }

  return (
    <Button type="button" variant={variant} onClick={handlePrint}>
      <Printer aria-hidden="true" />
      {label}
    </Button>
  );
}
