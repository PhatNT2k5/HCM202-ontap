import type { Letter } from '../../data/types'

/** Why the keyed answer is right, why each distractor is wrong, and the traps exams set on this point. */
export interface QuestionExplanation {
  why: string | undefined
  wrong: Partial<Record<Letter, string>>
  /** "Mẹo tránh bẫy": shared by every question on the same point */
  tips: string[]
  /** where the keyed answer comes from: printed on the paper, the fuexam comment vote, or the textbook */
  basis: string | undefined
}

/** tips.json: one tip per point the exams test, with every question it applies to */
type TipGroup = { ids: string[]; tip: string }

type ExplanationIndex = Record<string, QuestionExplanation>

let pending: Promise<ExplanationIndex> | null = null

async function fetchExplanations(): Promise<ExplanationIndex> {
  const [whyModule, notesModule, teacherModule, tipsModule, basisModule] = await Promise.all([
    import('../../data/explain/why.json'),
    import('../../data/explain/option-notes.json'),
    import('../../data/explain/why-teacher.json'),
    import('../../data/explain/tips.json'),
    import('../../data/explain/answer-basis.json'),
  ])
  const why = { ...(whyModule.default as Record<string, string>), ...(teacherModule.default as Record<string, string>) }
  const notes = notesModule.default as Record<string, Partial<Record<Letter, string>>>
  const tips = tipsByQuestion(tipsModule.default as TipGroup[])
  const basis = basisModule.default as Record<string, string>
  const index: ExplanationIndex = {}
  for (const id of new Set([...Object.keys(why), ...Object.keys(notes), ...tips.keys(), ...Object.keys(basis)])) {
    index[id] = { why: why[id], wrong: notes[id] ?? {}, tips: tips.get(id) ?? [], basis: basis[id] }
  }
  return index
}

export function tipsByQuestion(groups: readonly TipGroup[]): Map<string, string[]> {
  const byId = new Map<string, string[]>()
  for (const { ids, tip } of groups) {
    for (const id of ids) byId.set(id, [...(byId.get(id) ?? []), tip])
  }
  return byId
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
