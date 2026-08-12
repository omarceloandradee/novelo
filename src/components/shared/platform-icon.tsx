"use client";

import { Icon } from "@iconify/react";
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
import { Mail, PanelsTopLeft } from "lucide-react";
import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

type PlatformIconDefinition = {
  icon: IconifyIcon;
  color?: string;
};

// Os SVGs são entregues pelo Iconify. `logos:` é usado sempre que o conjunto
// possui uma versão oficial colorida; Meta e Perfil da Empresa usam o fallback
// equivalente da coleção Simple Icons por não existirem em `logos:`.
const platformIcons: Record<string, PlatformIconDefinition> = {
  instagram: { icon: instagramIcon },
  facebook: { icon: facebookIcon },
  linkedin: { icon: linkedInIcon },
  tiktok: { icon: tikTokIcon },
  meta: { icon: metaIcon, color: "#0668E1" },
  "meta-ads": { icon: metaIcon, color: "#0668E1" },
  google: { icon: googleIcon },
  "google-ads": { icon: googleAdsIcon },
  "google-analytics": { icon: googleAnalyticsIcon },
  "google-meu-negocio": { icon: googleMyBusinessIcon, color: "#4285F4" },
  whatsapp: { icon: whatsAppIcon },
};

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
      <Icon
        icon={definition.icon}
        ssr
        width={size}
        height={size}
        className={cn("shrink-0", className)}
        style={definition.color ? { color: definition.color } : undefined}
        focusable="false"
        {...accessibilityProps}
      />
    );
  }

  const fallbackSize: CSSProperties = { width: size, height: size };
  const FallbackIcon =
    platform === "email" || platform === "email-marketing" ? Mail : PanelsTopLeft;

  return (
    <FallbackIcon
      className={cn("shrink-0 text-primary dark:text-white", className)}
      style={fallbackSize}
      focusable="false"
      {...accessibilityProps}
    />
  );
}
