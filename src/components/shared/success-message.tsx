import { CircleCheck } from "lucide-react";
import type { ReactNode } from "react";

export function SuccessMessage({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="flex items-center gap-2 text-sm font-medium text-positive"
    >
      <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}
