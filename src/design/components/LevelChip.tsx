import { Sprout } from 'lucide-react'

/** "Cấp 3 · Đảo xanh" pill with the gradient leaf disc. */
export function LevelChip({ level, name }: { level: number; name: string }) {
  return (
    <span className="inline-flex items-center gap-2.5 rounded-full bg-surface-soft py-1.5 pr-4 pl-1.5 font-display text-sm font-medium text-ink">
      <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-accent-gradient text-accent-on">
        <Sprout className="size-4" />
      </span>
      Cấp {level} · {name}
    </span>
  )
}
