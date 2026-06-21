/** Removed — catalog preview audit logging is disabled. */
export function logCatalogPreviewFetch(
  _source: 'cache' | 'network' | 'in-flight',
  _meta?: { reason?: string; count?: number },
): void {
  /* no-op */
}
