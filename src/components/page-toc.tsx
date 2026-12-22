import { m } from '#/paraglide/messages'
import { useGlideToHash } from './ui'
import { useActiveHeading } from './use-active-heading'

/** "On this page" beside a long page, with the section being read marked. */
export function PageToc({
  entries,
  scrolls,
}: {
  entries: { id: string; title: string }[]
  /** One row that scrolls on a phone, for a list that would fill its first screen. */
  scrolls?: boolean
}) {
  const glideToHash = useGlideToHash()
  const active = useActiveHeading(entries.map((entry) => entry.id))
  return (
    <nav aria-label={m.features_toc()} className="ftoc" data-scrolls={scrolls ? 'true' : undefined}>
      <span className="mono-label">{m.features_toc()}</span>
      {entries.map((entry) => (
        <a
          aria-current={active === entry.id ? 'location' : undefined}
          href={`#${entry.id}`}
          key={entry.id}
          onClick={glideToHash}
        >
          {entry.title}
        </a>
      ))}
    </nav>
  )
}
