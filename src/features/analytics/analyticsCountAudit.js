/**
 * Analytics count audit helpers (programmatic only — no console output).
 */

export function buildAnalyticsCountAudit(_input) {
  return {
    timeRange: _input?.timeRange ?? 'all',
    snapshotRangeLabel: '',
    totals: [],
    responses: [],
    catalogMetrics: [],
    reviewMistakes: [],
    analyticsSnapshot: [],
  }
}

export function logAnalyticsCountAudit(_audit) {
  /* no-op */
}
