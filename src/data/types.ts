export type Letter = 'A' | 'B' | 'C' | 'D'

export const LETTERS: readonly Letter[] = ['A', 'B', 'C', 'D']

export interface QuestionSource {
  /** short exam code, e.g. "SP24 RE" */
  exam: string
  /** question number inside that exam paper */
  number: number
  /** path of the original screenshot, relative to the site root */
  image: string
  /** answer letter(s) as written for that paper (letters may differ between papers) */
  answer: string
}

export interface Question {
  id: string
  exams: string[]
  question: string
  options: Partial<Record<Letter, string>>
  answer: Letter[]
  uncertain: boolean
  note: string
  image: string
  sources: QuestionSource[]
  chapter: number
}

export interface Exam {
  id: string
  code: string
  questionIds: string[]
}

/** A question set extracted from one of the teacher's review mini-games. */
export interface TeacherSet {
  id: string
  /** the game's own title */
  title: string
  /** what the set covers, e.g. "Chương III: ..." */
  subtitle: string
  questionIds: string[]
}

export interface Chapter {
  id: number
  roman: string
  title: string
  topics: string[]
}
