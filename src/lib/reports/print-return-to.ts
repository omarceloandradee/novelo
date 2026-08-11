/**
 * Normalizes a post-print destination to a same-origin path. The value comes
 * from a query parameter, so leading slashes alone are not sufficient:
 * browsers can interpret backslashes as an authority separator.
 */
export function getSafeInternalReturnPath(
  returnTo: string | undefined,
  origin: string,
): string | null {
  if (!returnTo) return null;

  try {
    const base = new URL(origin);
    const candidate = new URL(decodeURIComponent(returnTo), base);

    if (candidate.origin !== base.origin) return null;

    return `${candidate.pathname}${candidate.search}${candidate.hash}`;
  } catch {
    return null;
  }
}
