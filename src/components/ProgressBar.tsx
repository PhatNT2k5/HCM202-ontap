export function ProgressBar({ value, max, thin = false, label }: { value: number; max: number; thin?: boolean; label?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div
      className={`pbar ${thin ? 'pbar--thin' : ''}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label}
    >
      <div className="pbar__fill" style={{ width: `${pct}%` }} />
    </div>
  )
}
