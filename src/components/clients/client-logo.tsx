import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type ClientLogoProps = {
  name: string;
  url: string | null;
  className?: string;
  framed?: boolean;
  accentColor?: string;
};

export function ClientLogo({ name, url, className, framed, accentColor }: ClientLogoProps) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <Avatar
      className={cn(
        "size-12 overflow-hidden rounded-full bg-card",
        framed ? "client-logo-frame" : "border border-border",
        className,
      )}
      style={accentColor ? { borderColor: accentColor } : undefined}
    >
      {url ? (
        <AvatarImage
          src={url}
          alt={`Logo de ${name}`}
          width={128}
          height={128}
          loading="lazy"
          decoding="async"
          className="rounded-full object-contain p-1"
        />
      ) : null}
      <AvatarFallback className="rounded-full bg-icon-neutral font-semibold text-icon-neutral-foreground">
        {initials || "MP"}
      </AvatarFallback>
    </Avatar>
  );
}
