import type { ReactNode } from 'react'
import { Fragment } from 'react'

const TAG = /<(?<name>\w+)>(?<inner>.*?)<\/\k<name>>/gu

/**
 * A message with markup in it, such as "Read the <link>install guide</link>." Each tag
 * becomes what `parts` makes of the text inside it, so a translator can move the link
 * within the sentence. Text outside the tags stays text.
 */
export function rich(text: string, parts: Record<string, (inner: string) => ReactNode>) {
  const out: ReactNode[] = []
  let at = 0
  for (const match of text.matchAll(TAG)) {
    const { name = '', inner = '' } = match.groups ?? {}
    out.push(text.slice(at, match.index))
    // A tag the caller has no part for shows its text, so a typo in a translation loses only the markup.
    const part = parts[name] ?? ((plain: string) => plain)
    out.push(<Fragment key={match.index}>{part(inner)}</Fragment>)
    at = match.index + match[0].length
  }
  out.push(text.slice(at))
  return out
}
