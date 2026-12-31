import { StatusIndicator } from "@/components/shared/product-ui";

export function ClientStatus({
  isActive,
  onDark,
  onBrandSurface,
}: {
  isActive: boolean;
  onDark?: boolean;
  onBrandSurface?: boolean;
}) {
  return (
    <StatusIndicator
      tone={isActive ? "positive" : "neutral"}
      onDark={onDark}
      onBrandSurface={onBrandSurface}
    >
      {isActive ? "Ativo" : "Inativo"}
    </StatusIndicator>
  );
}
