/** Whole number from a text field, kept within [min, max]; `fallback` for empty or junk input. */
export function clampInt(value: string, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value))
  if (value.trim() === '' || !Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}
