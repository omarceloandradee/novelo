"use client";

import googleMyBusinessIcon from "@iconify/icons-simple-icons/googlemybusiness";
import metaIcon from "@iconify/icons-simple-icons/meta";
import type { IconifyIcon } from "@iconify/types";
import facebookIcon from "@iconify/icons-logos/facebook";
import googleAdsIcon from "@iconify/icons-logos/google-ads";
import googleAnalyticsIcon from "@iconify/icons-logos/google-analytics";
import googleIcon from "@iconify/icons-logos/google-icon";
import linkedInIcon from "@iconify/icons-logos/linkedin-icon";
import tikTokIcon from "@iconify/icons-logos/tiktok-icon";
import whatsAppIcon from "@iconify/icons-logos/whatsapp-icon";
import instagramIcon from "@iconify/icons-skill-icons/instagram";
import Image from "next/image";
import { Mail, PanelsTopLeft } from "lucide-react";
import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

type PlatformIconDefinition = {
  icon: IconifyIcon;
  color?: string;
};

function createIconDataUri({ icon, color }: PlatformIconDefinition) {
  const body = icon.body.replace(/currentColor/g, color ?? "#000000");
  const viewBox = `${icon.left ?? 0} ${icon.top ?? 0} ${icon.width} ${icon.height}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Os SVGs são entregues pelo Iconify. `logos:` é usado sempre que o conjunto
// possui uma versão oficial colorida; Meta e Perfil da Empresa usam o fallback
// equivalente da coleção Simple Icons por não existirem em `logos:`.
const platformIcons: Record<string, PlatformIconDefinition> = {
  instagram: { icon: instagramIcon },
  facebook: { icon: facebookIcon },
  linkedin: { icon: linkedInIcon },
  tiktok: {
    icon: {
      ...tikTokIcon,
      body: tikTokIcon.body.replace("<path d=", '<path fill="currentColor" d='),
    },
  },
  meta: { icon: metaIcon, color: "#0668E1" },
  "meta-ads": { icon: metaIcon, color: "#0668E1" },
  google: { icon: googleIcon },
  "google-ads": { icon: googleAdsIcon },
  "google-analytics": { icon: googleAnalyticsIcon },
  "google-meu-negocio": { icon: googleMyBusinessIcon, color: "#4285F4" },
  whatsapp: { icon: whatsAppIcon },
};

const platformIconSources = Object.fromEntries(
  Object.entries(platformIcons).map(([platform, definition]) => [
    platform,
    createIconDataUri(definition),
  ]),
);

type PlatformIconProps = {
  platform: string;
  size?: number | string;
  className?: string;
  label?: string;
};

export function PlatformIcon({
  platform,
  size = 20,
  className,
  label,
}: PlatformIconProps) {
  const definition = platformIcons[platform];
  const accessibilityProps = label
    ? { "aria-label": label, role: "img" as const }
    : { "aria-hidden": true as const };

  if (definition) {
    return (
      <Image
        src={platformIconSources[platform]}
        alt={label ?? ""}
        aria-hidden={label ? undefined : true}
        role={label ? "img" : undefined}
        width={typeof size === "number" ? size : 20}
        height={typeof size === "number" ? size : 20}
        className={cn("shrink-0", className)}
        style={{ width: size, height: size }}
        decoding="sync"
        draggable={false}
        unoptimized
      />
    );
  }

  const fallbackSize: CSSProperties = { width: size, height: size };
  const FallbackIcon =
    platform === "email" || platform === "email-marketing" ? Mail : PanelsTopLeft;

  return (
    <FallbackIcon
      className={cn("shrink-0", className)}
      style={fallbackSize}
      focusable="false"
      {...accessibilityProps}
    />
  );
}
