import { EyeOff } from 'lucide-react'

/** Stands in for hidden text in the self tests; one click shows it. */
export function RevealButton({ label, onReveal }: { label: string; onReveal: () => void }) {
  return (
    <button
      type="button"
      onClick={onReveal}
      aria-label={label}
      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-dashed border-line-strong px-2.5 text-sm font-medium whitespace-nowrap text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink [&_svg]:size-4"
    >
      <EyeOff aria-hidden="true" /> Lật xem
    </button>
  )
}
