import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div
      className="space-y-8"
      aria-busy="true"
      aria-label="Carregando indicadores do dashboard"
      role="status"
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-3">
          <Skeleton className="h-12 w-72 max-w-full" />
          <Skeleton className="h-5 w-[28rem] max-w-full" />
        </div>
        <Skeleton className="h-11 w-52 rounded-xl" />
      </div>
      <section className="grid gap-6 lg:grid-cols-12" aria-hidden="true">
        <Skeleton className="min-h-[420px] rounded-3xl lg:col-span-8" />
        <div className="grid gap-6 lg:col-span-4 lg:grid-rows-2">
          <Skeleton className="min-h-[198px] rounded-3xl" />
          <Skeleton className="min-h-[198px] rounded-3xl" />
        </div>
        <Skeleton className="min-h-[220px] rounded-3xl lg:col-span-4" />
        <Skeleton className="min-h-[220px] rounded-3xl lg:col-span-8" />
      </section>
      <span className="sr-only">Carregando o período selecionado.</span>
    </div>
  );
}
