import { useEffect, useRef, useState } from 'react'
import { assetUrl } from '../data/catalog'
import type { Question } from '../data/types'
import { Image as ImageIcon } from './icons'
import { PixelWindow } from './PixelWindow'

/** Shows every original screenshot of a (merged) question, one tab per exam paper. */
export function ImageModal({ question, onClose }: { question: Question; onClose: () => void }) {
  const [active, setActive] = useState(0)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current()
      }
    }
    window.addEventListener('keydown', onKey, true)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = prevOverflow
    }
  }, [])

  const source = question.sources[active] ?? question.sources[0]

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Ảnh gốc câu hỏi" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(980px, 100%)' }}>
        <PixelWindow title={`Ảnh gốc · ${source.exam} câu ${source.number}`} icon={<ImageIcon />} onClose={onClose}>
          {question.sources.length > 1 && (
            <div className="tabs" role="tablist" aria-label="Chọn đề">
              {question.sources.map((s, i) => (
                <button
                  key={s.image}
                  type="button"
                  role="tab"
                  aria-selected={i === active}
                  className="btn btn--sm btn--ghost"
                  onClick={() => setActive(i)}
                >
                  {s.exam} · câu {s.number}
                </button>
              ))}
            </div>
          )}
          <a href={assetUrl(source.image)} target="_blank" rel="noreferrer" title="Mở ảnh kích thước đầy đủ">
            <img className="modal__img" src={assetUrl(source.image)} alt={`Ảnh chụp câu ${source.number} đề ${source.exam}`} />
          </a>
          <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>
            Đáp án ghi cho đề này: <b>{source.answer}</b>
            {question.sources.length > 1 && ' · Thứ tự A/B/C/D có thể khác giữa các đề.'} · Nhấn <span className="kbd">Esc</span> để đóng.
          </p>
        </PixelWindow>
      </div>
    </div>
  )
}
