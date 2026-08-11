import Image from "next/image";

export function CreatedByNeto() {
  return (
    <aside
      data-print="hide"
      className="pointer-events-none fixed bottom-4 right-4 z-40 hidden flex-col items-center gap-0.5 min-[360px]:flex sm:bottom-5 sm:right-5"
      aria-label="Criado por Neto"
    >
      <span className="font-heading text-[9px] font-medium tracking-[0.18em] text-foreground/45">
        CRIADO POR
      </span>
      <Image
        src="/branding/logo-neto.webp"
        alt="Neto"
        width={336}
        height={203}
        sizes="(min-width: 640px) 112px, 96px"
        className="h-auto w-24 object-contain opacity-80 drop-shadow-sm sm:w-28"
      />
    </aside>
  );
}
