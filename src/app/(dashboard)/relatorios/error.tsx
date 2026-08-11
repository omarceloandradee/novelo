"use client";

import { CircleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function ReportsError({ reset }: { reset: () => void }) {
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden="true" />
      <AlertTitle>Não foi possível carregar os relatórios</AlertTitle>
      <AlertDescription>
        Verifique se a migration da Fase 3 foi aplicada e tente novamente.
        <Button variant="outline" size="sm" className="mt-4" onClick={reset}>
          Tentar novamente
        </Button>
      </AlertDescription>
    </Alert>
  );
}

