export const PUBLIC_REPORT_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43,128}$/;

export function getPublicReportPath(token: string) {
  if (!PUBLIC_REPORT_TOKEN_PATTERN.test(token)) {
    throw new Error("Token público inválido.");
  }

  return `/r/${encodeURIComponent(token)}`;
}

export function getPublicConsolidatedReportPath(token: string) {
  if (!PUBLIC_REPORT_TOKEN_PATTERN.test(token)) {
    throw new Error("Token p\u00fablico inv\u00e1lido.");
  }

  return `/c/${encodeURIComponent(token)}`;
}

export function isPublicReportAvailable(
  values: {
    status: "draft" | "complete" | "published";
    isActive: boolean;
    expiresAt: string | null;
    revokedAt?: string | null;
  },
  now = new Date(),
) {
  if (values.status !== "published" || !values.isActive || values.revokedAt != null) return false;
  if (!values.expiresAt) return true;

  const expiresAt = new Date(values.expiresAt);
  return Number.isFinite(expiresAt.getTime()) && expiresAt > now;
}
