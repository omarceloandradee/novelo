const printReturnPath = /^\/(?:dashboard|relatorios(?:\/(?:consolidados\/)?[a-z0-9-]+(?:\/visualizar)?)?|[rc]\/[a-z0-9_-]+)\/?$/i;

/** Accept the relative application routes emitted by PrintReportButton. */
export function getSafeInternalReturnPath(
  returnTo: string | undefined,
  origin: string,
): string | null {
  if (!returnTo?.startsWith("/") || returnTo.startsWith("//")) return null;

  try {
    const base = new URL(origin);
    // The router has already decoded the outer query value. Preserve escapes in
    // the destination's own query string and reject ambiguous path separators.
    const rawPath = returnTo.split(/[?#]/, 1)[0];
    if (/[\\\u0000-\u001f\u007f]|%(?:2f|5c|25)/i.test(rawPath)) return null;
    const candidate = new URL(returnTo, base);

    if (candidate.origin !== base.origin || !printReturnPath.test(candidate.pathname)) {
      return null;
    }

    return `${candidate.pathname}${candidate.search}${candidate.hash}`;
  } catch {
    return null;
  }
}
