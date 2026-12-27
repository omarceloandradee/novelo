export const PRINT_COMPACT_PAGE_CAPACITY = 12;
export const PRINT_CONTINUATION_PAGE_CAPACITY = 12;

export function chunkPrintItems<T>(items: T[]): T[][] {
  if (items.length <= PRINT_COMPACT_PAGE_CAPACITY) return [items];

  const pageCount = Math.ceil(items.length / PRINT_CONTINUATION_PAGE_CAPACITY);
  const baseSize = Math.floor(items.length / pageCount);
  const remainder = items.length % pageCount;
  const chunks: T[][] = [];
  let start = 0;

  for (let page = 0; page < pageCount; page += 1) {
    const size = baseSize + (page < remainder ? 1 : 0);
    chunks.push(items.slice(start, start + size));
    start += size;
  }

  return chunks;
}

export function getPrintMetricColumns(metricCount: number) {
  return metricCount <= 6 ? 3 : 4;
}

export function getPrintBarWidth(value: number | null, maximum: number) {
  if (value === null || maximum <= 0) return 0;
  return Math.max(0, Math.min(100, (value / maximum) * 100));
}
