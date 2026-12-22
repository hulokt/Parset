export const REPORT_VERSION = "parset_coaching_v4";
export const PROMPT_REVISION = 6;
const LEGACY_VERSION = "pesco_coaching_v4";

// The report shape hasn't changed. Older clients only recognize the original tag.
export function isCoachingV4(version: unknown) {
  return version === REPORT_VERSION || version === LEGACY_VERSION;
}

export function reportVersionFor(requested: unknown) {
  return requested === REPORT_VERSION ? REPORT_VERSION : LEGACY_VERSION;
}

/** Adapt the response without rewriting a saved report or relabeling an older schema. */
export function cachedReportFor(report: unknown, requested: unknown) {
  if (!report || typeof report !== "object" || !("version" in report) || !isCoachingV4(report.version)) return report;
  return { ...report, version: reportVersionFor(requested) };
}
