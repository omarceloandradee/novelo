import type { ReactNode } from "react";

import { CreatedByNeto } from "@/components/shared/created-by-neto";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh">
      {children}
      <CreatedByNeto />
    </main>
  );
}
