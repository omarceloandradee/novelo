export function getReportSectionId(section: string, idPrefix?: string) {
  return idPrefix ? `${idPrefix}-${section}` : section;
}
