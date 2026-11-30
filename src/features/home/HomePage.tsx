import { Decor, Ground, Sprite, type SpriteName } from '../../components/art'
import { ArrowRight, BookOpen, Clock, Shuffle, Undo } from '../../components/icons'
import { Marquee } from '../../components/Marquee'
import { InstallButton } from '../pwa/InstallApp'
import { PixelWindow } from '../../components/PixelWindow'
import { ProgressBar } from '../../components/ProgressBar'
import { CHAPTERS, EXAMS, MOCK_DEFAULTS, QUESTIONS, assetUrl, questionsOfChapter } from '../../data/catalog'
import { href } from '../../lib/router'
import { useProgress, type ProgressState } from '../progress/progressStore'
import type { ReactNode } from 'react'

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

interface ModeCardProps {
  href: string
  title: string
  text: string
  icon: ReactNode
  foot: string
}

function ModeCard({ href: to, title, text, icon, foot }: ModeCardProps) {
  return (
    <a className="card card--hover mode-card" href={to}>
      <span className="mode-card__icon">{icon}</span>
      <h3>{title}</h3>
      <p>{text}</p>
      <span className="mode-card__foot">
        {foot} <ArrowRight />
      </span>
    </a>
  )
}

const CHAPTER_SPRITES: SpriteName[] = ['sprout', 'pot', 'crystal', 'book', 'heart', 'flower']

export function HomePage() {
  const progress = useProgress()
  const totalDone = Object.keys(progress.stats).length
  const resumable = Object.values(progress.active)
    .filter((s) => !s.finished)
    .sort((a, b) => b.startedAt - a.startedAt)[0]
  const uncertainCount = QUESTIONS.filter((q) => q.uncertain).length

  return (
    <>
      <section className="hero">
        <Decor
          items={[
            { name: 'sparkle', top: '26px', left: '46%', size: 22, anim: 'twinkle', wide: true },
            { name: 'sparkles', top: '120px', left: '2%', size: 26, anim: 'twinkle', delay: 0.8, wide: true },
            { name: 'star', top: '64px', right: '3%', size: 20, anim: 'twinkle', delay: 0.3 },
            { name: 'cloud', top: '18px', right: '22%', size: 70, wide: true },
            { name: 'heart-2', top: '210px', left: '44%', size: 18, anim: 'bob', wide: true },
          ]}
        />
        <div className="container">
          <div className="hero__grid">
            <div className="hero__copy">
              <div className="hero__kicker">
                <span className="tag">
                  <Sprite name="flower" size={16} /> Đề thi FE · HCM202
                </span>
              </div>
              <h1 className="hero__title">
                <span>Ôn thi</span>
                <span className="accent">Tư tưởng</span>
                <span>Hồ Chí Minh</span>
              </h1>
              <p className="hero__lead">
                {QUESTIONS.length} câu hỏi từ {EXAMS.length} đề FE (SP24 → FA26), đã gộp câu trùng. Chọn đáp án là biết ngay
                đúng sai — mèo sẽ vui hoặc buồn cùng bạn.
              </p>
              <div className="hero__actions">
                {resumable ? (
                  <a className="btn" href={href('/quiz', { mode: resumable.mode, exam: resumable.examId, chapter: resumable.chapter, resume: 1 })}>
                    Tiếp tục: {resumable.label} <ArrowRight />
                  </a>
                ) : (
                  <a className="btn" href="#modes">
                    Bắt đầu ôn <ArrowRight />
                  </a>
                )}
                <a className="btn btn--ghost" href={href('/setup', { mode: 'mock' })}>
                  <Clock /> Thi thử {MOCK_DEFAULTS.minutes}′
                </a>
                <InstallButton />
              </div>
            </div>
            <div className="hero__art">
              <img className="scene" src={assetUrl('art/scene.webp')} alt="Mèo pixel ngồi giữa vườn hoa cạnh chiếc máy tính đang mỉm cười" />
              <div className="speech" aria-hidden="true">
                Sẵn sàng ôn!
                <div className="loading-bar">
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            </div>
          </div>
        </div>
        <Ground />
      </section>

      <div className="container">
        <Marquee
          items={[
            'Lofi beats để ôn thi ♪',
            `${QUESTIONS.length} câu · ${EXAMS.length} đề · 6 chương`,
            `Bạn đã làm ${totalDone} câu`,
            'Phím tắt: A B C D + Enter',
            'Cố lên, sắp qua môn rồi!',
          ]}
        />
      </div>

      <section className="section" id="modes">
        <div className="container">
          <Decor
            items={[
              { name: 'mushroom', top: '20px', right: '-40px', size: 34, wide: true },
              { name: 'sparkle', top: '200px', left: '-30px', size: 18, anim: 'twinkle', wide: true },
            ]}
          />
          <div className="section__head">
            <div>
              <span className="tag">Chế độ</span>
              <h2>Chọn cách ôn</h2>
            </div>
            <span className="divider" />
            <p className="muted" style={{ maxWidth: 360, fontSize: 13 }}>
              Tiến độ, câu sai và điểm được lưu ngay trên trình duyệt này.
            </p>
          </div>
          <div className="grid grid--modes">
            <ModeCard
              href="#exams"
              title="Theo đề"
              text="Làm lần lượt đúng thứ tự câu của từng đề FE gốc."
              icon={<Sprite name="book" size={34} />}
              foot={`${EXAMS.length} đề`}
            />
            <ModeCard
              href="#chapters"
              title="Theo chương"
              text="Ôn tập trung từng chương I–VI theo giáo trình."
              icon={<Sprite name="sprout" size={34} />}
              foot="6 chương"
            />
            <ModeCard
              href={href('/setup', { mode: 'random' })}
              title="Trộn ngẫu nhiên"
              text="Bốc ngẫu nhiên N câu từ ngân hàng, lọc theo chương."
              icon={<Shuffle />}
              foot="Tùy chọn"
            />
            <ModeCard
              href={href('/setup', { mode: 'mock' })}
              title="Thi thử"
              text={`Hẹn giờ như đề thật: ${MOCK_DEFAULTS.questions} câu, ${MOCK_DEFAULTS.minutes} phút. Nộp bài mới hiện đáp án.`}
              icon={<Clock />}
              foot="Bấm giờ"
            />
            <ModeCard
              href={href('/quiz', { mode: 'wrong' })}
              title="Ôn câu sai"
              text="Làm lại các câu từng trả lời sai đến khi đúng hết."
              icon={<Undo />}
              foot={`${progress.wrong.length} câu`}
            />
          </div>
        </div>
      </section>

      <section className="section" id="exams">
        <div className="container">
          <Decor
            items={[
              { name: 'flower-3', top: '60px', left: '-44px', size: 34, wide: true },
              { name: 'star-2', top: '10px', right: '-26px', size: 22, anim: 'twinkle', wide: true },
            ]}
          />
          <PixelWindow title="C:\HCM202\DE_THI" icon={<BookOpen />}>
            <div className="section__head">
              <div>
                <span className="tag">Đề thi</span>
                <h2>{EXAMS.length} đề FE</h2>
              </div>
              <span className="divider" />
              <p className="muted" style={{ fontSize: 13, maxWidth: 380 }}>
                {uncertainCount} câu có đáp án chưa chắc được gắn nhãn cảnh báo — luôn có nút xem ảnh gốc.
              </p>
            </div>
            <div className="grid grid--exams">
              {EXAMS.map((exam) => {
                const { done, correct } = coverage(exam.questionIds, progress)
                const total = exam.questionIds.length
                return (
                  <a key={exam.id} className="card card--hover exam-card" href={href('/quiz', { mode: 'exam', exam: exam.id })}>
                    <span className="exam-card__code">{exam.code}</span>
                    <span className="exam-card__meta">
                      <span>{total} câu</span>
                      <span>{done ? `đã làm ${done}` : 'Chưa làm'}</span>
                    </span>
                    <ProgressBar value={done} max={total} thin label={`Tiến độ đề ${exam.code}`} />
                    {done > 0 && (
                      <span className="exam-card__score">
                        {correct} đúng · {done - correct} sai
                      </span>
                    )}
                  </a>
                )
              })}
            </div>
          </PixelWindow>
        </div>
      </section>

      <section className="section" id="chapters">
        <div className="container">
          <Decor
            items={[
              { name: 'tulip', top: '30px', right: '-40px', size: 34, wide: true },
              { name: 'sparkles', top: '260px', left: '-36px', size: 24, anim: 'twinkle', wide: true },
            ]}
          />
          <div className="section__head">
            <div>
              <span className="tag">Ôn tập</span>
              <h2>Theo chương</h2>
            </div>
            <span className="divider" />
            <p className="muted" style={{ fontSize: 13, maxWidth: 380 }}>
              Chương được gán tự động bằng cách đối chiếu câu hỏi với slide bài giảng.
            </p>
          </div>
          <div className="grid grid--chapters">
            {CHAPTERS.map((ch, i) => {
              const ids = questionsOfChapter(ch.id).map((q) => q.id)
              const { done } = coverage(ids, progress)
              return (
                <a key={ch.id} className="card card--hover chapter-card" href={href('/quiz', { mode: 'chapter', chapter: ch.id })}>
                  <span className="chapter-card__num">{ch.roman}</span>
                  <div>
                    <h3>{ch.title}</h3>
                    <ul>
                      {ch.topics.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                    <div className="exam-card__meta" style={{ marginBottom: 6 }}>
                      <span>
                        <Sprite name={CHAPTER_SPRITES[i]} size={14} /> {ids.length} câu
                      </span>
                      <span>
                        {done}/{ids.length} đã làm
                      </span>
                    </div>
                    <ProgressBar value={done} max={ids.length} thin label={`Tiến độ chương ${ch.roman}`} />
                  </div>
                </a>
              )
            })}
          </div>
        </div>
      </section>
    </>
  )
}

