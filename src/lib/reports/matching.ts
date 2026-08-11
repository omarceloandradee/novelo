type MetricSnapshot = {
  id: string;
  client_metric_id: string | null;
  slug: string;
  value: number | null;
};

type PlatformSnapshot = {
  platform_slug: string;
  metrics: MetricSnapshot[];
};

type LeadSourceSnapshot = {
  id: string;
  client_lead_source_id: string | null;
  slug: string;
  value: number | null;
};

function metricFallbackKey(platformSlug: string, metricSlug: string) {
  return `${platformSlug}:${metricSlug}`;
}

export function matchPreviousMetricValues(
  currentPlatforms: PlatformSnapshot[],
  previousPlatforms: PlatformSnapshot[],
) {
  const previousByClientMetric = new Map<string, number | null>();
  const previousBySnapshotKey = new Map<string, number | null>();

  for (const platform of previousPlatforms) {
    for (const metric of platform.metrics) {
      if (metric.client_metric_id) {
        previousByClientMetric.set(metric.client_metric_id, metric.value);
      }
      previousBySnapshotKey.set(
        metricFallbackKey(platform.platform_slug, metric.slug),
        metric.value,
      );
    }
  }

  return Object.fromEntries(
    currentPlatforms.flatMap((platform) =>
      platform.metrics.map((metric) => {
        const byClientMetric = metric.client_metric_id
          ? previousByClientMetric.get(metric.client_metric_id)
          : undefined;
        const value =
          byClientMetric !== undefined
            ? byClientMetric
            : (previousBySnapshotKey.get(
                metricFallbackKey(platform.platform_slug, metric.slug),
              ) ?? null);
        return [metric.id, value];
      }),
    ),
  ) as Record<string, number | null>;
}

export function matchPreviousLeadSourceValues(
  currentSources: LeadSourceSnapshot[],
  previousSources: LeadSourceSnapshot[],
) {
  const previousByClientSource = new Map<string, number | null>();
  const previousBySlug = new Map<string, number | null>();

  for (const source of previousSources) {
    if (source.client_lead_source_id) {
      previousByClientSource.set(source.client_lead_source_id, source.value);
    }
    previousBySlug.set(source.slug, source.value);
  }

  return Object.fromEntries(
    currentSources.map((source) => {
      const byClientSource = source.client_lead_source_id
        ? previousByClientSource.get(source.client_lead_source_id)
        : undefined;
      return [
        source.id,
        byClientSource !== undefined
          ? byClientSource
          : (previousBySlug.get(source.slug) ?? null),
      ];
    }),
  ) as Record<string, number | null>;
}
