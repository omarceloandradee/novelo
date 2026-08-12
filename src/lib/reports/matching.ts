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

type LeadSourceMetricSnapshot = {
  id: string;
  client_lead_source_metric_id: string | null;
  slug: string;
  value: number | null;
};

type LeadSourceGroupSnapshot = {
  slug: string;
  client_lead_source_id: string | null;
  metrics: LeadSourceMetricSnapshot[];
};

function platformMetricFallbackKey(platformSlug: string, metricSlug: string) {
  return `${platformSlug}:${metricSlug}`;
}

function leadMetricFallbackKey(sourceSlug: string, metricSlug: string) {
  return `${sourceSlug}:${metricSlug}`;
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
        platformMetricFallbackKey(platform.platform_slug, metric.slug),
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
                platformMetricFallbackKey(platform.platform_slug, metric.slug),
              ) ?? null);
        return [metric.id, value];
      }),
    ),
  ) as Record<string, number | null>;
}

export function matchPreviousLeadSourceValues(
  currentSources: LeadSourceGroupSnapshot[],
  previousSources: LeadSourceGroupSnapshot[],
) {
  const previousByClientMetric = new Map<string, number | null>();
  const previousByCompositeKey = new Map<string, number | null>();

  for (const source of previousSources) {
    for (const metric of source.metrics) {
      if (metric.client_lead_source_metric_id) {
        previousByClientMetric.set(metric.client_lead_source_metric_id, metric.value);
      }
      previousByCompositeKey.set(
        leadMetricFallbackKey(source.slug, metric.slug),
        metric.value,
      );
    }
  }

  return Object.fromEntries(
    currentSources.flatMap((source) =>
      source.metrics.map((metric) => {
        const byClientMetric = metric.client_lead_source_metric_id
          ? previousByClientMetric.get(metric.client_lead_source_metric_id)
          : undefined;
        const value =
          byClientMetric !== undefined
            ? byClientMetric
            : (previousByCompositeKey.get(
                leadMetricFallbackKey(source.slug, metric.slug),
              ) ?? null);
        return [metric.id, value];
      }),
    ),
  ) as Record<string, number | null>;
}
