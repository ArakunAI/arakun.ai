import { m } from '#/paraglide/messages'

/**
 * "On this page" beside a long page. The site's script marks the section being read and
 * glides to a heading on a click (`pageToc` in src/site-client.ts).
 */
export function PageToc({
  entries,
  scrolls,
}: {
  entries: { id: string; title: string }[]
  /** One row that scrolls on a phone, for a list that would fill its first screen. */
  scrolls?: boolean
}) {
  return (
    <nav
      aria-label={m.features_toc()}
      className="ftoc"
      data-scrolls={scrolls ? 'true' : undefined}
      data-toc=""
    >
      <span className="mono-label">{m.features_toc()}</span>
      {entries.map((entry, i) => (
        <a aria-current={i === 0 ? 'location' : undefined} href={`#${entry.id}`} key={entry.id}>
          {entry.title}
        </a>
      ))}
    </nav>
  )
}
