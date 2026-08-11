"use client";

import { CircleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function ClientsError({ reset }: { reset: () => void }) {
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden="true" />
      <AlertTitle>Não foi possível carregar os clientes</AlertTitle>
      <AlertDescription>
        Verifique se as migrations foram aplicadas e tente novamente.
        <Button variant="outline" size="sm" className="mt-4" onClick={reset}>
          Tentar novamente
        </Button>
      </AlertDescription>
    </Alert>
  );
}

