/**
 * Sync codes as people type them: "k7q2 mx9p", "K7Q2-MX9P" and "K7Q2MX9P" are the same code,
 * and letters easy to confuse are read as the digit (O → 0, I / L → 1), as Crockford base32 intends.
 * Must accept exactly what api/sync.ts generates.
 */
const CODE_RE = /^[0-9A-HJKMNP-TV-Z]{8}$/

export function normalizeCode(input: string): string | null {
  const code = input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
  return CODE_RE.test(code) ? code : null
}

/** "K7Q2MX9P" → "K7Q2-MX9P" */
export function formatCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`
}
