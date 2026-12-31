import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/utils";

type BrandProps = {
  href?: string;
  inverse?: boolean;
  sidebar?: boolean;
  compact?: boolean;
  className?: string;
};

export function NoveloSymbol({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("shrink-0", className)}
      viewBox="0 0 478 458"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    ><path
        fill="#D5FF44"
        d="M4.766 279.261c.265-12.921-.821-27.464-.907-40.874l-.196-111.576C3.701 107.059 2.048 78.609 6.42 60.421 21.512.704 96.975-12.47 141.723 22.652c21.884 17.176 47.453 54.225 65.36 77.057a3404.154 3404.154 0 0 0 105.982 134.896c5.795 7.126 24.781 32.894 29.41 36.845.657.261 6.244 6.702 7.058 7.628 26.386 30.028 67.179 38.554 100.77 14.647 5.097-3.627 9.253-6.666 13.36-11.775 4.454-5.541 3.944-14.924 10.028-18.199.428 24.622.565 49.249.412 73.874.014 13.296.723 35.043-1.039 47.35a75.212 75.212 0 0 1-7.813 24.415c-25.971 49.988-92.538 55.349-136.021 25.007-16.297-11.371-33.76-37.145-46.44-53.654l-74.62-96.537c-17.048-21.983-48.103-65.707-71.569-77.925l-.181 123.345c-.009 17.764 1.259 57.908-2.226 73.363-2.821 12.078-8.982 23.118-17.778 31.861-12.287 12.245-28.298 18.464-45.583 18.387-17.737.023-34.757-6.996-47.321-19.515C5.381 415.386 1.873 391.635 3.398 367.274c1.108-17.696-1.974-75.314 1.368-88.013Z"
      />
      <path
        fill="#D5FF44"
        d="M4.766 279.261c3.814-4.9 5.816-18.84 9.1-25.373 23.925-47.598 72.907-70.647 122.735-47.607l-.181 123.345c-.009 17.764 1.259 57.908-2.226 73.363-2.821 12.078-8.982 23.118-17.778 31.861-12.287 12.245-28.298 18.464-45.583 18.387-17.737.023-34.757-6.996-47.321-19.515C5.381 415.386 1.873 391.635 3.398 367.274c1.108-17.696-1.974-75.314 1.368-88.013Z"
      />
      <path
        fill="#D5FF44"
        d="M342.475 271.45c-.031-5.586-1.53-12.217-1.416-18.855 1.051-61.087-.23-119.63.234-180.936.554-73.251 92.46-93.873 126.212-30.849 14.327 30.18 3.76 116.506 6.967 152.452 1.692 18.963.151 52.334-.781 70.489-6.084 3.275-5.574 12.658-10.028 18.199-4.107 5.109-8.263 8.148-13.36 11.775-33.591 23.907-74.384 15.381-100.77-14.647-.814-.926-6.401-7.367-7.058-7.628Z"
      />
    </svg>
  );
}

export function Brand({
  href,
  inverse = false,
  sidebar = false,
  compact = false,
  className,
}: BrandProps) {
  const content = (
    <span
      className={cn("novelo-brand inline-flex w-fit items-center gap-3", className)}
    >
      {sidebar ? (
        <>
          <Image
            src="/novelo-logo.svg"
            alt="Novelo"
            width={2000}
            height={458}
            loading="lazy"
            draggable={false}
            className={cn("w-auto dark:hidden", compact ? "h-6" : "h-8")}
          />
          <Image
            src="/novelo-logo-sidebar.svg"
            alt="Novelo"
            width={1500}
            height={344}
            loading="lazy"
            draggable={false}
            className={cn("hidden w-auto dark:block", compact ? "h-6" : "h-8")}
          />
        </>
      ) : inverse ? (
        <>
          <NoveloSymbol className={compact ? "h-7 w-7" : "h-9 w-9"} />
          {!compact ? (
            <span className="font-heading text-[1.7rem] font-bold tracking-[-0.045em] text-white">
              Novelo
            </span>
          ) : null}
        </>
      ) : (
        <Image
          src="/novelo-logo.svg"
          alt="Novelo"
          width={2000}
          height={458}
          loading="eager"
          draggable={false}
          className={cn("w-auto", compact ? "h-6" : "h-8")}
        />
      )}
    </span>
  );

  if (!href) {
    return content;
  }

  return (
    <Link href={href} aria-label="Novelo — ir para o dashboard">
      {content}
    </Link>
  );
}
