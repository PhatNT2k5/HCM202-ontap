import { ArrowRight } from '../../components/icons'
import { ProgressBar } from '../../components/ProgressBar'
import { CHAPTER_BY_ID, QUESTION_BY_ID, TEACHER_ALL_ID, TEACHER_SETS, TEACHER_SET_BY_ID } from '../../data/catalog'
import type { TeacherSet } from '../../data/types'
import { href } from '../../lib/router'
import type { ProgressState } from '../progress/progressStore'

function badgeOf(set: TeacherSet): string {
  if (set.id === TEACHER_ALL_ID) return '★'
  const first = QUESTION_BY_ID.get(set.questionIds[0] ?? '')
  return CHAPTER_BY_ID.get(first?.chapter ?? 0)?.roman ?? '?'
}

function TeacherSetRow({ set, progress }: { set: TeacherSet; progress: ProgressState }) {
  const total = set.questionIds.length
  const done = set.questionIds.filter((id) => progress.stats[id]).length
  return (
    <li>
      <a className="chapter" href={href('/quiz', { mode: 'teacher', exam: set.id })}>
        <span className="chapter__num" aria-hidden="true">
          {badgeOf(set)}
        </span>
        <span className="chapter__body">
          <span className="chapter__title">{set.title}</span>
          <span className="chapter__topics">{set.subtitle}</span>
        </span>
        <span className="chapter__progress">
          <span className="chapter__count">
            {done}/{total} câu
          </span>
          <ProgressBar value={done} max={total} thin label={`Tiến độ ${set.title}`} />
        </span>
        <ArrowRight className="chapter__go" aria-hidden="true" />
      </a>
    </li>
  )
}

/** "Đề của thầy": the question banks of the teacher's four review mini-games. */
export function TeacherSection({ progress }: { progress: ProgressState }) {
  const all = TEACHER_SET_BY_ID.get(TEACHER_ALL_ID)
  return (
    <section className="section" id="teacher" aria-labelledby="teacher-title">
      <div className="container">
        <div className="section__head">
          <h2 id="teacher-title" className="section__title">
            Đề của thầy
          </h2>
          <p className="section__note">Câu hỏi trích từ 4 trò chơi ôn tập thầy làm, có giải thích theo giáo trình.</p>
        </div>
        <ol className="chapters">
          {TEACHER_SETS.map((set) => (
            <TeacherSetRow key={set.id} set={set} progress={progress} />
          ))}
          {all && <TeacherSetRow set={all} progress={progress} />}
        </ol>
      </div>
    </section>
  )
}
