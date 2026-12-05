/**
 * Data-integrity rules shared by scripts/verify-data.ts and the Vitest suite.
 * Every function is pure: it reports problems, it never repairs data.
 */
import { createHash } from 'node:crypto'
import type { Letter, Question } from '../../src/data/types.ts'
import type { Dataset } from './dataset.ts'

const LETTERS: readonly Letter[] = ['A', 'B', 'C', 'D']

/** Fields that define a question for the learner; any change to these is a content change. */
const CONTENT_FIELDS = ['question', 'options', 'answer', 'uncertain', 'note', 'chapter', 'exams', 'image', 'sources'] as const

/** Stable JSON: object keys sorted, so key order in a file never changes a digest. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`
  }
  return JSON.stringify(value)
}

export function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

export function questionDigest(q: Question): string {
  const content: Record<string, unknown> = { id: q.id }
  for (const field of CONTENT_FIELDS) content[field] = q[field]
  return sha256(canonical(content))
}

export interface Counts {
  exams: number
  examSlots: number
  feQuestions: number
  teacherQuestions: number
  teacherSets: number
  perExam: Record<string, number>
  perChapter: Record<string, number>
  perTeacherSet: Record<string, number>
  multiAnswer: number
  threeOptions: number
  uncertain: number
  sourceImages: number
  whyFe: number
  whyTeacher: number
  optionNotes: number
}

function tally<T>(items: readonly T[], key: (item: T) => string | number): Record<string, number> {
  const out: Record<string, number> = {}
  for (const item of items) {
    const k = String(key(item))
    out[k] = (out[k] ?? 0) + 1
  }
  return out
}

export function countDataset(d: Dataset): Counts {
  return {
    exams: d.exams.length,
    examSlots: d.exams.reduce((sum, e) => sum + e.questionIds.length, 0),
    feQuestions: d.fe.length,
    teacherQuestions: d.teacher.questions.length,
    teacherSets: d.teacher.sets.length,
    perExam: Object.fromEntries(d.exams.map((e) => [e.code, e.questionIds.length])),
    perChapter: tally(d.fe, (q) => q.chapter),
    perTeacherSet: Object.fromEntries(d.teacher.sets.map((s) => [s.id, s.questionIds.length])),
    multiAnswer: d.fe.filter((q) => q.answer.length > 1).length,
    threeOptions: d.fe.filter((q) => Object.keys(q.options).length === 3).length,
    uncertain: d.fe.filter((q) => q.uncertain).length,
    sourceImages: d.fe.reduce((sum, q) => sum + q.sources.length, 0),
    whyFe: Object.keys(d.why).length,
    whyTeacher: Object.keys(d.whyTeacher).length,
    optionNotes: Object.keys(d.optionNotes).length,
  }
}

/** Structural rules every dataset must satisfy on its own. */
export function checkDataset(d: Dataset): string[] {
  const issues: string[] = []
  const all = [...d.fe, ...d.teacher.questions]
  const seen = new Set<string>()
  for (const q of all) {
    if (seen.has(q.id)) issues.push(`${q.id}: duplicate id`)
    seen.add(q.id)
    if (!q.question?.trim()) issues.push(`${q.id}: empty question`)
    const letters = Object.keys(q.options) as Letter[]
    if (letters.length < 2) issues.push(`${q.id}: fewer than 2 options`)
    for (const l of letters) {
      if (!LETTERS.includes(l)) issues.push(`${q.id}: unknown option letter ${l}`)
      if (!q.options[l]?.trim()) issues.push(`${q.id}: empty option ${l}`)
    }
    if (q.answer.length === 0) issues.push(`${q.id}: no answer`)
    if (new Set(q.answer).size !== q.answer.length) issues.push(`${q.id}: repeated answer letter`)
    for (const l of q.answer) if (q.options[l] === undefined) issues.push(`${q.id}: answer ${l} is not an option`)
    if (!Number.isInteger(q.chapter) || q.chapter < 1 || q.chapter > 6) issues.push(`${q.id}: chapter ${q.chapter} out of 1–6`)
  }

  const feById = new Map(d.fe.map((q) => [q.id, q]))
  const examIds = new Set<string>()
  for (const exam of d.exams) {
    if (examIds.has(exam.id)) issues.push(`exam ${exam.id}: duplicate`)
    examIds.add(exam.id)
    for (const id of exam.questionIds) if (!feById.has(id)) issues.push(`exam ${exam.code}: unknown question ${id}`)
    // a few original papers really print the same question twice (SP24 câu 12 & 24, SU25 câu 5 & 8):
    // allowed only when each occurrence has its own screenshot in that paper
    for (const [id, times] of Object.entries(tally(exam.questionIds, (id) => id))) {
      const shots = feById.get(id)?.sources.filter((s) => s.exam === exam.code).length ?? 0
      if (times !== shots) issues.push(`exam ${exam.code}: ${id} appears ${times}× but has ${shots} screenshot(s)`)
    }
  }
  // every FE question appears in at least one exam, and each listed exam really contains it
  const feIds = new Set(feById.keys())
  const examCodesById = new Map<string, Set<string>>()
  for (const exam of d.exams) for (const id of exam.questionIds) {
    if (!examCodesById.has(id)) examCodesById.set(id, new Set())
    examCodesById.get(id)?.add(exam.code)
  }
  for (const q of d.fe) {
    const codes = examCodesById.get(q.id)
    if (!codes) issues.push(`${q.id}: in no exam`)
    else if (q.exams.some((c) => !codes.has(c))) issues.push(`${q.id}: lists exam not containing it`)
    if (q.sources.length === 0) issues.push(`${q.id}: FE question without source image`)
  }

  const teacherIds = new Set(d.teacher.questions.map((q) => q.id))
  for (const set of d.teacher.sets) {
    for (const id of set.questionIds) if (!teacherIds.has(id)) issues.push(`teacher set ${set.id}: unknown question ${id}`)
  }
  for (const id of Object.keys(d.why)) if (!feIds.has(id)) issues.push(`why: unknown question ${id}`)
  for (const id of Object.keys(d.whyTeacher)) if (!teacherIds.has(id)) issues.push(`why-teacher: unknown question ${id}`)
  for (const [id, notes] of Object.entries(d.optionNotes)) {
    const q = d.fe.find((x) => x.id === id)
    if (!q) {
      issues.push(`option-notes: unknown question ${id}`)
      continue
    }
    for (const l of Object.keys(notes) as Letter[]) {
      if (q.answer.includes(l)) issues.push(`option-notes ${id}: note on correct answer ${l}`)
    }
  }
  return issues
}

/**
 * Splits `after` into what `before` already had and the teacher sets added since
 * (new games from the teacher). Comparing `before` with `kept` then proves the old
 * data is untouched while new sets are allowed.
 */
export function splitAddedTeacherSets(before: Dataset, after: Dataset): { kept: Dataset; added: string[] } {
  const known = new Set(before.teacher.sets.map((s) => s.id))
  const addedSets = after.teacher.sets.filter((s) => !known.has(s.id))
  const addedIds = new Set(addedSets.flatMap((s) => s.questionIds))
  const kept = structuredClone(after)
  kept.teacher.sets = kept.teacher.sets.filter((s) => known.has(s.id))
  kept.teacher.questions = kept.teacher.questions.filter((q) => !addedIds.has(q.id))
  kept.whyTeacher = Object.fromEntries(Object.entries(kept.whyTeacher).filter(([id]) => !addedIds.has(id)))
  return { kept, added: addedSets.map((s) => s.id) }
}

/** Field-by-field comparison of two datasets. Empty result = identical content. */
export function compareDatasets(before: Dataset, after: Dataset): string[] {
  const diffs: string[] = []
  const compareQuestions = (label: string, a: Question[], b: Question[]) => {
    const mapB = new Map(b.map((q) => [q.id, q]))
    const idsA = new Set(a.map((q) => q.id))
    for (const qa of a) {
      const qb = mapB.get(qa.id)
      if (!qb) {
        diffs.push(`${label} ${qa.id}: missing after migration`)
        continue
      }
      for (const field of CONTENT_FIELDS) {
        if (canonical(qa[field]) !== canonical(qb[field])) diffs.push(`${label} ${qa.id}: field "${field}" differs`)
      }
    }
    for (const qb of b) if (!idsA.has(qb.id)) diffs.push(`${label} ${qb.id}: added by migration`)
    if (canonical(a.map((q) => q.id)) !== canonical(b.map((q) => q.id))) diffs.push(`${label}: question order differs`)
  }
  compareQuestions('fe', before.fe, after.fe)
  compareQuestions('teacher', before.teacher.questions, after.teacher.questions)

  if (canonical(before.exams) !== canonical(after.exams)) {
    const mapB = new Map(after.exams.map((e) => [e.id, e]))
    for (const ea of before.exams) {
      const eb = mapB.get(ea.id)
      if (!eb) diffs.push(`exam ${ea.code}: missing`)
      else if (canonical(ea) !== canonical(eb)) diffs.push(`exam ${ea.code}: code or question order differs`)
    }
    if (before.exams.length !== after.exams.length) diffs.push(`exams: count ${before.exams.length} → ${after.exams.length}`)
  }
  if (canonical(before.teacher.sets) !== canonical(after.teacher.sets)) diffs.push('teacher sets differ')
  if (canonical(before.why) !== canonical(after.why)) diffs.push('why explanations differ')
  if (canonical(before.whyTeacher) !== canonical(after.whyTeacher)) diffs.push('teacher explanations differ')
  if (canonical(before.optionNotes) !== canonical(after.optionNotes)) diffs.push('option notes differ')
  return diffs
}

export interface Manifest {
  generatedFrom: string
  counts: Counts
  /** digest of the whole dataset (all six files, canonical form) */
  datasetSha256: string
  /** per-question content digest, FE and teacher */
  questions: Record<string, string>
}

export function datasetDigest(d: Dataset): string {
  return sha256(canonical(d))
}

export function buildManifest(d: Dataset, generatedFrom: string): Manifest {
  const questions: Record<string, string> = {}
  for (const q of [...d.fe, ...d.teacher.questions]) questions[q.id] = questionDigest(q)
  return { generatedFrom, counts: countDataset(d), datasetSha256: datasetDigest(d), questions }
}

/** Checks a dataset against the manifest written when it was generated. */
export function checkManifest(d: Dataset, m: Manifest): string[] {
  const issues: string[] = []
  if (canonical(countDataset(d)) !== canonical(m.counts)) issues.push('counts differ from manifest')
  for (const q of [...d.fe, ...d.teacher.questions]) {
    const expected = m.questions[q.id]
    if (!expected) issues.push(`${q.id}: not in manifest`)
    else if (expected !== questionDigest(q)) issues.push(`${q.id}: content differs from manifest`)
  }
  const ids = new Set([...d.fe, ...d.teacher.questions].map((q) => q.id))
  for (const id of Object.keys(m.questions)) if (!ids.has(id)) issues.push(`${id}: in manifest but missing`)
  if (datasetDigest(d) !== m.datasetSha256) issues.push('dataset digest differs from manifest')
  return issues
}
