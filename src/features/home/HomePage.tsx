import type { ReactNode } from 'react'
import { ArrowRight, Clock, Shuffle, Undo } from '../../components/icons'
import { ProgressBar } from '../../components/ProgressBar'
import { CHAPTERS, EXAMS, MOCK_DEFAULTS, QUESTIONS, assetUrl, questionsOfChapter } from '../../data/catalog'
import { href } from '../../lib/router'
import { InstallButton } from '../pwa/InstallApp'
import { TeacherSection } from '../teacher/TeacherSection'
import { useProgress, type ProgressState } from '../progress/progressStore'

function coverage(ids: string[], progress: ProgressState): { done: number; correct: number } {
  let done = 0
  let correct = 0
  for (const id of ids) {
    const s = progress.stats[id]
    if (!s) continue
    done += 1
    if (s.lastCorrect) correct += 1
  }
  return { done, correct }
}

interface ModeLinkProps {
  to: string
  title: string
  text: string
  icon: ReactNode
  count?: string
}

function ModeLink({ to, title, text, icon, count }: ModeLinkProps) {
  return (
    <a className="mode" href={to}>
      <span className="mode__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="mode__body">
        <span className="mode__title">
          {title}
          {count && <span className="mode__count">{count}</span>}
        </span>
        <span className="mode__text">{text}</span>
      </span>
    </a>
  )
}

function ProgressSummary({ progress }: { progress: ProgressState }) {
  const all = coverage(
    QUESTIONS.map((q) => q.id),
    progress,
  )
  if (all.done === 0) {
    return <p className="summary summary--empty">Chưa làm câu nào. Bắt đầu với một đề hoặc một chương bên dưới.</p>
  }
  const rate = Math.round((all.correct / all.done) * 100)
  return (
    <dl className="summary">
      <div className="summary__item summary__item--wide">
        <dt>Đã làm</dt>
        <dd>
          <span className="num-pixel">{all.done}</span>
          <span className="summary__of">/{QUESTIONS.length} câu</span>
        </dd>
        <ProgressBar value={all.done} max={QUESTIONS.length} thin label="Độ phủ ngân hàng câu hỏi" />
      </div>
      <div className="summary__item">
        <dt>Trả lời đúng</dt>
        <dd>
          <span className="num-pixel">{rate}%</span>
        </dd>
      </div>
      <div className="summary__item">
        <dt>Câu sai chờ ôn</dt>
        <dd>
          <span className="num-pixel">{progress.wrong.length}</span>
          {progress.wrong.length > 0 && (
            <a className="summary__link" href={href('/quiz', { mode: 'wrong' })}>
              Ôn ngay
            </a>
          )}
        </dd>
      </div>
    </dl>
  )
}

export function HomePage() {
  const progress = useProgress()
  const resumable = Object.values(progress.active)
    .filter((s) => !s.finished)
    .sort((a, b) => b.startedAt - a.startedAt)[0]
  const uncertainCount = QUESTIONS.filter((q) => q.uncertain).length

  return (
    <>
      <section className="hero">
        <div className="container hero__grid">
          <div className="hero__copy">
            <h1 className="hero__title">Ôn thi Tư tưởng Hồ Chí Minh</h1>
            <p className="hero__lead">
              {QUESTIONS.length} câu trắc nghiệm từ {EXAMS.length} đề FE, từ SP24 đến FA26, đã gộp các câu trùng. Chọn đáp án là biết
              ngay đúng hay sai, câu sai tự vào danh sách ôn lại.
            </p>
            <div className="hero__actions">
              {resumable ? (
                <a
                  className="btn btn--primary"
                  href={href('/quiz', { mode: resumable.mode, exam: resumable.examId, chapter: resumable.chapter, resume: 1 })}
                >
                  Làm tiếp {resumable.label}
                </a>
              ) : (
                <a className="btn btn--primary" href="#exams">
                  Chọn đề để bắt đầu
                </a>
              )}
              <a className="btn" href={href('/setup', { mode: 'mock' })}>
                <Clock /> Thi thử {MOCK_DEFAULTS.minutes} phút
              </a>
              <InstallButton className="btn btn--quiet" />
            </div>
          </div>
          <img className="hero__scene" src={assetUrl('art/scene.webp')} alt="Mèo pixel ngồi giữa vườn hoa cạnh chiếc máy tính" />
        </div>
        <div className="container">
          <ProgressSummary progress={progress} />
        </div>
      </section>

      <TeacherSection progress={progress} />

      <section className="section" id="modes" aria-labelledby="modes-title">
        <div className="container">
          <h2 id="modes-title" className="section__title">
            Luyện tập
          </h2>
          <div className="modes">
            <ModeLink
              to={href('/setup', { mode: 'random' })}
              title="Trộn ngẫu nhiên"
              text="Bốc số câu tùy chọn, lọc theo chương."
              icon={<Shuffle />}
            />
            <ModeLink
              to={href('/setup', { mode: 'mock' })}
              title="Thi thử"
              text={`${MOCK_DEFAULTS.questions} câu trong ${MOCK_DEFAULTS.minutes} phút, nộp bài mới biết đáp án.`}
              icon={<Clock />}
            />
            <ModeLink
              to={href('/quiz', { mode: 'wrong' })}
              title="Ôn câu sai"
              text="Làm lại các câu từng sai cho đến khi đúng."
              icon={<Undo />}
              count={progress.wrong.length ? `${progress.wrong.length} câu` : undefined}
            />
          </div>
        </div>
      </section>

      <section className="section" id="exams" aria-labelledby="exams-title">
        <div className="container">
          <div className="section__head">
            <h2 id="exams-title" className="section__title">
              Đề thi FE
            </h2>
            <p className="section__note">{uncertainCount} câu có đáp án chưa chắc được đánh dấu và luôn xem được ảnh gốc.</p>
          </div>
          <ul className="exams">
            {EXAMS.map((exam) => {
              const { done, correct } = coverage(exam.questionIds, progress)
              const total = exam.questionIds.length
              return (
                <li key={exam.id}>
                  <a className="exam" href={href('/quiz', { mode: 'exam', exam: exam.id })}>
                    <span className="exam__code">{exam.code}</span>
                    <span className="exam__meta">
                      {done ? (
                        <>
                          {done}/{total} câu
                          <span className="exam__score">
                            {correct > 0 && <span className="t-good">{correct} đúng</span>}
                            {done - correct > 0 && <span className="t-bad">{done - correct} sai</span>}
                          </span>
                        </>
                      ) : (
                        `${total} câu`
                      )}
                    </span>
                    <ProgressBar value={done} max={total} thin label={`Tiến độ đề ${exam.code}`} />
                  </a>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className="section" id="chapters" aria-labelledby="chapters-title">
        <div className="container">
          <div className="section__head">
            <h2 id="chapters-title" className="section__title">
              Theo chương
            </h2>
            <p className="section__note">Chương được gán bằng cách đối chiếu câu hỏi với slide bài giảng.</p>
          </div>
          <ol className="chapters">
            {CHAPTERS.map((ch) => {
              const ids = questionsOfChapter(ch.id).map((q) => q.id)
              const { done } = coverage(ids, progress)
              return (
                <li key={ch.id}>
                  <a className="chapter" href={href('/quiz', { mode: 'chapter', chapter: ch.id })}>
                    <span className="chapter__num" aria-hidden="true">
                      {ch.roman}
                    </span>
                    <span className="chapter__body">
                      <span className="chapter__title">
                        <span className="sr-only">Chương {ch.roman}: </span>
                        {ch.title}
                      </span>
                      <span className="chapter__topics">{ch.topics.join('; ')}</span>
                    </span>
                    <span className="chapter__progress">
                      <span className="chapter__count">
                        {done}/{ids.length} câu
                      </span>
                      <ProgressBar value={done} max={ids.length} thin label={`Tiến độ chương ${ch.roman}`} />
                    </span>
                    <ArrowRight className="chapter__go" aria-hidden="true" />
                  </a>
                </li>
              )
            })}
          </ol>
        </div>
      </section>
    </>
  )
}
