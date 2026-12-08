import examsJson from './exams.json'
import feJson from './bank/fe.json'
import teacherJson from './bank/teacher.json'
import type { Chapter, Exam, Letter, Question, TeacherSet } from './types'

/** FE exam bank. Teacher questions are kept apart so random and FE mock modes stay FE-only; mastery counts both. */
export const QUESTIONS = feJson as Question[]

/** "Đề của thầy": questions extracted from the teacher's mini-games (scripts/extract_teacher.py). */
export const TEACHER_QUESTIONS = teacherJson.questions as Question[]
const TEACHER_QUESTION_IDS = new Set(TEACHER_QUESTIONS.map((q) => q.id))

/** Virtual set id that plays every teacher question, shuffled. */
export const TEACHER_ALL_ID = 'thay-all'

export const TEACHER_SETS: TeacherSet[] = teacherJson.sets as TeacherSet[]
export const TEACHER_SET_BY_ID = new Map<string, TeacherSet>([
  ...TEACHER_SETS.map((s): [string, TeacherSet] => [s.id, s]),
  [
    TEACHER_ALL_ID,
    {
      id: TEACHER_ALL_ID,
      title: 'Tất cả đề của thầy',
      subtitle: `Trộn ${TEACHER_QUESTIONS.length} câu từ ${TEACHER_SETS.length} bộ`,
      questionIds: TEACHER_QUESTIONS.map((q) => q.id),
    },
  ],
])

/** Every question that counts towards the mastery score and the island: FE bank plus the teacher's sets. */
export const MASTERY_QUESTIONS: Question[] = [...QUESTIONS, ...TEACHER_QUESTIONS]

/** Mastery questions of one chapter (FE and teacher). */
export function masteryIdsOfChapter(chapter: number): string[] {
  return MASTERY_QUESTIONS.filter((q) => q.chapter === chapter).map((q) => q.id)
}

export const QUESTION_BY_ID = new Map([...QUESTIONS, ...TEACHER_QUESTIONS].map((q) => [q.id, q]))

export function isTeacherQuestion(question: Question): boolean {
  return TEACHER_QUESTION_IDS.has(question.id)
}

/** Teacher questions have no screenshot of an original exam paper. */
export function hasSourceImage(question: Question): boolean {
  return question.image !== ''
}

const TERM_ORDER: Record<string, number> = { SP: 0, SU: 1, FA: 2 }

function examSortKey(code: string): number {
  const match = /^(SP|SU|FA)(\d{2})/.exec(code)
  if (!match) return 0
  return Number(match[2]) * 10 + TERM_ORDER[match[1]]
}

/** Exams ordered oldest → newest, then by code. */
export const EXAMS: Exam[] = (examsJson as Exam[])
  .slice()
  .sort((a, b) => examSortKey(a.code) - examSortKey(b.code) || a.code.localeCompare(b.code))

export const EXAM_BY_ID = new Map(EXAMS.map((e) => [e.id, e]))

export const CHAPTERS: Chapter[] = [
  {
    id: 1,
    roman: 'I',
    title: 'Khái niệm, đối tượng, phương pháp nghiên cứu và ý nghĩa học tập',
    topics: ['Khái niệm tư tưởng Hồ Chí Minh', 'Đối tượng & phương pháp nghiên cứu', 'Ý nghĩa học tập môn học'],
  },
  {
    id: 2,
    roman: 'II',
    title: 'Cơ sở, quá trình hình thành và phát triển tư tưởng Hồ Chí Minh',
    topics: ['Cơ sở hình thành', 'Quá trình hình thành & phát triển', 'Giá trị tư tưởng Hồ Chí Minh'],
  },
  {
    id: 3,
    roman: 'III',
    title: 'Độc lập dân tộc và chủ nghĩa xã hội',
    topics: ['Độc lập dân tộc & cách mạng giải phóng dân tộc', 'Chủ nghĩa xã hội & thời kỳ quá độ', 'Quan hệ độc lập dân tộc – CNXH'],
  },
  {
    id: 4,
    roman: 'IV',
    title: 'Đảng Cộng sản Việt Nam và Nhà nước của dân, do dân, vì dân',
    topics: ['Tính tất yếu, vai trò của Đảng', 'Nhà nước dân chủ, pháp quyền, trong sạch', 'Xây dựng Đảng & Nhà nước hiện nay'],
  },
  {
    id: 5,
    roman: 'V',
    title: 'Đại đoàn kết toàn dân tộc và đoàn kết quốc tế',
    topics: ['Vai trò, lực lượng, điều kiện đại đoàn kết', 'Mặt trận dân tộc thống nhất', 'Đoàn kết quốc tế'],
  },
  {
    id: 6,
    roman: 'VI',
    title: 'Văn hóa, đạo đức, con người',
    topics: ['Tư tưởng về văn hóa', 'Tư tưởng về đạo đức', 'Tư tưởng về con người'],
  },
]

export const CHAPTER_BY_ID = new Map(CHAPTERS.map((c) => [c.id, c]))

/** Roman chapter badge of a teacher set: "IV", or a range such as "II–V" when its questions span chapters. */
export function teacherSetChapterLabel(set: TeacherSet): string {
  const chapters = set.questionIds.map((id) => QUESTION_BY_ID.get(id)?.chapter).filter((c): c is number => c !== undefined)
  if (!chapters.length) return '?'
  const roman = (id: number): string => CHAPTER_BY_ID.get(id)?.roman ?? '?'
  const [lo, hi] = [Math.min(...chapters), Math.max(...chapters)]
  return lo === hi ? roman(lo) : `${roman(lo)}–${roman(hi)}`
}

export function questionsOfChapter(chapter: number): Question[] {
  return QUESTIONS.filter((q) => q.chapter === chapter)
}

export function optionLetters(question: Question): Letter[] {
  return (['A', 'B', 'C', 'D'] as const).filter((l) => question.options[l] !== undefined)
}

export function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path}`
}

/** Real FE format used for the timed mock exam. */
export const MOCK_DEFAULTS = { questions: 60, minutes: 60 } as const

/** Midterm progress test ("PT"): drawn from the teacher's questions, since the teacher writes the test. */
export const PT_EXAM_ID = 'pt'
export const PT_DEFAULTS = { questions: 20, minutes: 20 } as const

/** Distinct teacher questions of the chosen sets (all sets when none is given). */
export function ptPoolIds(setIds?: readonly string[]): string[] {
  const sets = setIds?.length ? TEACHER_SETS.filter((s) => setIds.includes(s.id)) : TEACHER_SETS
  return [...new Set(sets.flatMap((s) => s.questionIds))].filter((id) => TEACHER_QUESTION_IDS.has(id))
}
