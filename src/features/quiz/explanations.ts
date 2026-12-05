import type { Letter } from '../../data/types'

/** Why the keyed answer is right, plus why each distractor is wrong. */
export interface QuestionExplanation {
  why: string | undefined
  wrong: Partial<Record<Letter, string>>
}

type ExplanationIndex = Record<string, QuestionExplanation>

let pending: Promise<ExplanationIndex> | null = null

async function fetchExplanations(): Promise<ExplanationIndex> {
  const [whyModule, notesModule, teacherModule] = await Promise.all([
    import('../../data/explain/why.json'),
    import('../../data/explain/option-notes.json'),
    import('../../data/explain/why-teacher.json'),
  ])
  const why = { ...(whyModule.default as Record<string, string>), ...(teacherModule.default as Record<string, string>) }
  const notes = notesModule.default as Record<string, Partial<Record<Letter, string>>>
  const index: ExplanationIndex = {}
  for (const id of new Set([...Object.keys(why), ...Object.keys(notes)])) {
    index[id] = { why: why[id], wrong: notes[id] ?? {} }
  }
  return index
}

/** Explanations (~300 KB) load on first use instead of shipping in the main bundle. */
export function loadExplanations(): Promise<ExplanationIndex> {
  pending ??= fetchExplanations().catch((error: unknown) => {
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
