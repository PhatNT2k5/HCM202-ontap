import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CURRENT_DIR, CURRENT_FILES, LEGACY_FILES, MANIFEST_PATH, loadDataset, parseSource } from './lib/dataset.ts'
import {
  type Manifest,
  checkDataset,
  checkManifest,
  compareDatasets,
  countDataset,
  splitAddedTeacherSets,
} from './lib/integrity.ts'

const current = loadDataset({ kind: 'dir', dir: CURRENT_DIR }, CURRENT_FILES)
const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) as Manifest

function hasLegacyTag(): boolean {
  try {
    execFileSync('git', ['rev-parse', '--verify', '--quiet', 'legacy-v1^{commit}'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

describe('question bank integrity', () => {
  it('breaks no structural rule', () => {
    expect(checkDataset(current)).toEqual([])
  })

  it('matches the manifest written by the migration (no hand edits since)', () => {
    expect(checkManifest(current, manifest)).toEqual([])
  })

  it('has the size of the original bank', () => {
    const c = countDataset(current)
    expect(c.exams).toBe(18)
    expect(c.examSlots).toBe(1040)
    expect(c.feQuestions).toBe(518)
    // 195 from the four games in v1, plus Giải Mã Mê Cung (32 + 19 Party questions the game keeps unused) Trúc Xanh (50), Ghép Hình Đoàn Kết (65) and the 20-question Đề PT
    expect(c.teacherQuestions).toBe(381)
    expect(c.teacherSets).toBe(8)
    expect(c.sourceImages).toBe(1040)
    expect(Object.values(c.perChapter).reduce((a, b) => a + b, 0)).toBe(518)
  })

  it('keeps the two papers that print one question twice, one screenshot each', () => {
    const repeated = current.exams.flatMap((e) =>
      e.questionIds.filter((id, i) => e.questionIds.indexOf(id) !== i).map((id) => `${e.code}:${id}`),
    )
    expect(repeated.sort()).toEqual(['SP24:fa24-009', 'SU25:fa25-002'])
  })
})

/** Proof-reading fixes made after v1, each also recorded in scripts/question_fixes.json. */
const FIXED_SINCE_V1 = [
  'fe fa26-c2-038: field "options" differs', // OCR "Liên mình" → "Liên minh"
]

describe.runIf(hasLegacyTag())('migration from app v1 (tag legacy-v1)', () => {
  it('is identical to v1 in every field of every question, exam and explanation, bar the listed fixes', () => {
    const legacy = loadDataset(parseSource('git:legacy-v1'), LEGACY_FILES)
    const { kept, added } = splitAddedTeacherSets(legacy, current)
    expect(added).toEqual(['thay-5', 'thay-6', 'thay-7', 'thay-8'])
    expect(compareDatasets(legacy, kept)).toEqual(FIXED_SINCE_V1)
  })
})

describe('integrity rules catch broken data', () => {
  const clone = () => structuredClone(current)

  it('flags an answer letter that is not an option', () => {
    const d = clone()
    const q = d.fe.find((x) => Object.keys(x.options).length === 3)
    if (!q) throw new Error('fixture needs a 3-option question')
    const missing = (['A', 'B', 'C', 'D'] as const).find((l) => q.options[l] === undefined)
    if (!missing) throw new Error('no missing letter')
    q.answer = [missing]
    expect(checkDataset(d)).toContain(`${q.id}: answer ${missing} is not an option`)
  })

  it('flags an empty option and a duplicate id', () => {
    const d = clone()
    d.fe[0].options.A = '  '
    d.fe[2].id = d.fe[1].id
    const issues = checkDataset(d)
    expect(issues).toContain(`${d.fe[0].id}: empty option A`)
    expect(issues).toContain(`${d.fe[1].id}: duplicate id`)
  })

  it('detects any content change against v1 and against the manifest', () => {
    const d = clone()
    d.fe[5].answer = d.fe[5].answer[0] === 'A' ? ['B'] : ['A']
    expect(compareDatasets(current, d)).toEqual([`fe ${d.fe[5].id}: field "answer" differs`])
    expect(checkManifest(d, manifest)).toContain(`${d.fe[5].id}: content differs from manifest`)
  })
})
