import { Badge } from "@/components/ui/badge";

export function ClientStatus({ isActive }: { isActive: boolean }) {
  return (
    <Badge
      variant="outline"
      className={`rounded-full px-3 ${
        isActive
          ? "border-emerald-200 bg-emerald-50/80 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300"
          : "border-border bg-muted text-muted-foreground"
      }`}
    >
      <span
        className={`size-1.5 rounded-full ${isActive ? "bg-emerald-500" : "bg-muted-foreground"}`}
        aria-hidden="true"
      />
      {isActive ? "Ativo" : "Inativo"}
    </Badge>
  );
}
