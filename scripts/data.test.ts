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

/**
 * FA26 C1/C2 questions switched after v1 to the answer key printed on the paper, where the
 * community vote had picked another option (recorded per paper in scripts/overrides.json).
 */
const PRINTED_KEY_IDS = [
  'fa24-034', 'fa25-044', 'fa26-c1-003', 'fa26-c1-009', 'fa26-c1-014', 'fa26-c1-028', 'fa26-c1-029', 'fa26-c1-033',
  'fa26-c1-036', 'fa26-c1-039', 'fa26-c1-045', 'fa26-c1-048', 'fa26-c1-050', 'fa26-c1-055', 'fa26-c1-057', 'fa26-c2-038',
]

/** Every intended change since v1; anything else is an accidental edit. */
const FIXED_SINCE_V1 = [
  ...PRINTED_KEY_IDS.flatMap((id) => [`fe ${id}: field "answer" differs`, `fe ${id}: field "sources" differs`]),
  // the printed key settles what used to be flagged as doubtful
  'fe fa26-c1-009: field "note" differs',
  'fe fa26-c1-014: field "uncertain" differs',
  'fe fa26-c1-014: field "note" differs',
  'fe fa26-c2-038: field "options" differs', // OCR "Liên mình" → "Liên minh" (scripts/question_fixes.json)
  // second proof-reading pass against the screenshots (scripts/question_fixes.json)
  ...[
    ['fa24-019', 'options'], // "giữa giữa" printed twice on the paper
    ['fa24-025', 'question'], // "nhân mạnh" → "nhấn mạnh"
    ['fa24-033', 'options'], // OCR "1906 - 1909" → "1908 - 1909"
    ['fa24-059', 'question'], // "trong trong" printed twice on the paper
    ['fa24-re-010', 'question'], // "cần bộ … như thể nào" → "cán bộ … như thế nào"
    ['fa25-040', 'options'], // "niệm tin" → "niềm tin"
    ['fa26-c1-002', 'options'], // "Tân Hỏi" → "Tân Hợi"
    ['fa26-c1-032', 'question'], // "tử khoảng" → "từ khoảng"
    ['fa26-c1-050', 'question'], // "văn hoa" (misprint on the paper) → "văn hóa"
    ['fa26-re-045', 'options'], // "Xây dụng" → "Xây dựng"
    ['fa26-re-050', 'question'], // "Xây dụng" → "Xây dựng"
    ['fa26-re-053', 'options'], // "Kiến định" → "Kiên định"
    ['sp24-b5-027', 'options'], // "Chỉnh thế" → "Chỉnh thể"
    ['sp24-b5-045', 'options'], // "Chú nghĩa" → "Chủ nghĩa"
    ['sp25-004', 'options'], // "không thế" → "không thể"
  ].map(([id, field]) => `fe ${id}: field "${field}" differs`),
  // FA26 RE #57 prints the same A–D order as SP24/SU26 RE, so its key is C, not the CSV's B
  'fe fa26-re-057: field "sources" differs',
  'fe fa26-re-057: field "note" differs',
  // SP24 RE #4 asks what must not be done; the fuexam vote (A) is what must be done, the twin question keys B
  'fe sp24-re-004: field "answer" differs',
  'fe sp24-re-004: field "sources" differs',
  'fe sp24-re-004: field "options" differs', // "cảm hóa, ... giác" cut off on the screenshot → full wording
  'why explanations differ', // rewritten for the printed-key answers
  'option notes differ',
].sort()

describe.runIf(hasLegacyTag())('migration from app v1 (tag legacy-v1)', () => {
  it('is identical to v1 in every field of every question, exam and explanation, bar the listed fixes', () => {
    const legacy = loadDataset(parseSource('git:legacy-v1'), LEGACY_FILES)
    const { kept, added } = splitAddedTeacherSets(legacy, current)
    expect(added).toEqual(['thay-5', 'thay-6', 'thay-7', 'thay-8'])
    expect(compareDatasets(legacy, kept).sort()).toEqual(FIXED_SINCE_V1)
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
