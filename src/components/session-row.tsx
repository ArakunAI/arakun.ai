// Apart from ui.tsx, so the toast (Celebrate.tsx) can draw a row without importing the
// buttons that ask for the toast.

export type Tone = 'success' | 'error' | 'attention' | 'draft' | 'accent'

export function StatusPill({ tone = 'success', label }: { tone?: Tone; label: string }) {
  return (
    <span className="pill" data-tone={tone}>
      {label}
    </span>
  )
}

export function SessionRow({
  text,
  time,
  tone,
  label,
}: {
  text: string
  time: string
  tone: Tone
  label: string
}) {
  return (
    <div className="sr">
      <div className="t">
        <span className="m">{text}</span>
        <span className="w">{time}</span>
      </div>
      <StatusPill label={label} tone={tone} />
    </div>
  )
}
