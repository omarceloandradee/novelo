import Image from "next/image";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type ClientLogoProps = {
  name: string;
  url: string | null;
  className?: string;
};

export function ClientLogo({ name, url, className }: ClientLogoProps) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <Avatar className={cn("size-12 overflow-hidden rounded-full border border-primary/10 bg-card shadow-sm", className)}>
      {url ? (
        <Image
          src={url}
          alt={`Logo de ${name}`}
          width={96}
          height={96}
          className="size-full rounded-full object-contain p-1"
          unoptimized={url.endsWith(".svg")}
        />
      ) : (
        <AvatarFallback className="rounded-full bg-accent font-semibold text-accent-foreground">
          {initials || "MP"}
        </AvatarFallback>
      )}
    </Avatar>
  );
}
