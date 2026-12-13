import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { assetUrl } from '../../data/catalog'
import type { Question } from '../../data/types'
import { Dialog } from '../../design/components/Dialog'
import { cn } from '../../lib/cn'
import printedKeys from '../../data/explain/printed-keys.json'

/** Keys stamped on a screenshot (FA26 C1/C2) that the community vote and the textbook overrule. */
interface PrintedKey {
  printed: string
  reason: string
}

const PRINTED_KEYS: Record<string, PrintedKey | undefined> = printedKeys

interface SourceImageDialogProps {
  question: Question | null
  onClose: () => void
  /** false during a mock exam: the key written for the paper would give the answer away */
  showAnswer: boolean
}

/** Every original screenshot of a (merged) question, one tab per exam paper. */
export function SourceImageDialog({ question, onClose, showAnswer }: SourceImageDialogProps) {
  return (
    <Dialog open={question !== null} onClose={onClose} title="Ảnh gốc câu hỏi" className="w-[min(1000px,calc(100vw-2rem))]">
      {question && <SourceImages key={question.id} question={question} showAnswer={showAnswer} />}
    </Dialog>
  )
}

function SourceImages({ question, showAnswer }: { question: Question; showAnswer: boolean }) {
  const [active, setActive] = useState(0)
  const source = question.sources[active] ?? question.sources[0]
  if (!source) return <p className="text-ink-muted">Câu này không có ảnh gốc.</p>
  const url = assetUrl(source.image)
  const printed = PRINTED_KEYS[source.image]
  return (
    <div className="space-y-3">
      {question.sources.length > 1 && (
        <div role="tablist" aria-label="Chọn đề" className="flex flex-wrap gap-2">
          {question.sources.map((s, i) => (
            <button
              key={s.image}
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={cn(
                'h-9 rounded-md px-3 font-display text-sm font-medium',
                i === active ? 'bg-ink text-canvas' : 'bg-surface-soft text-ink hover:bg-accent-soft',
              )}
            >
              {s.exam}, câu {s.number}
            </button>
          ))}
        </div>
      )}
      <p className="font-medium">
        Đề {source.exam}, câu {source.number}
      </p>
      <a href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border border-line bg-white">
        <img src={url} alt={`Ảnh chụp câu ${source.number} đề ${source.exam}`} className="mx-auto max-h-[65dvh] w-auto" />
      </a>
      {showAnswer && printed && (
        <p role="note" className="rounded-md border border-line bg-surface-soft p-3 text-sm text-ink">
          Ảnh in sẵn <b>Đáp án: {printed.printed}</b> nhưng đáp án in đó sai, app chấm <b>{source.answer}</b>.{' '}
          {printed.reason}
        </p>
      )}
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
        {showAnswer ? (
          <span>
            Đáp án ghi cho đề này: <b className="text-ink">{source.answer}</b>
            {question.sources.length > 1 && '. Thứ tự A/B/C/D có thể khác giữa các đề'}.
          </span>
        ) : (
          <span>Đáp án được ẩn cho đến khi nộp bài.</span>
        )}
        <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-accent-ink hover:underline">
          Mở ảnh cỡ lớn <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      </p>
    </div>
  )
}
