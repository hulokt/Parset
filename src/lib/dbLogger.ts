/* Structured DB logger — no console output in production app code. */

type Json = Record<string, unknown> | unknown[] | string | number | boolean | null | undefined

export function dbLogStart(_context: string, _action: string, _payload?: Json): string {
  return `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`
}

export function dbLogSuccess(_context: string, _id: string, _summary?: Json): void {
  /* no-op */
}

export function dbLogError(_context: string, _id: string, _error: unknown, _details?: Json): void {
  /* no-op */
}
