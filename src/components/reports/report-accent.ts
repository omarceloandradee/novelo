// Use custom colors only for client identity. Older snapshots can contain the
// former Novelo default, which uses the current brand frame on display.
export function displayReportAccent(accent: string | null): string | undefined {
  if (!accent || accent.toUpperCase() === "#483EA2") return undefined;
  return accent;
}
