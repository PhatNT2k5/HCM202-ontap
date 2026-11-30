type Explanations = Record<string, string>

let pending: Promise<Explanations> | null = null

/** Explanations (~120 KB) load on first use instead of shipping in the main bundle. */
export function loadExplanations(): Promise<Explanations> {
  pending ??= import('../../data/explanations.json')
    .then((mod) => mod.default as Explanations)
    .catch((error: unknown) => {
      console.warn('[explanations] failed to load', error)
      pending = null
      return {}
    })
  return pending
}

/** Start fetching early (e.g. when a quiz opens) so the first reveal is instant. */
export function preloadExplanations(): void {
  void loadExplanations()
}
