import type { MouseEvent, ReactNode } from 'react'

const NEWLINE = /\r\n?/gu
const FENCE = '```'
const HEADING = /^#{1,6}\s+(?<text>.*)$/u
const LIST_ITEM = /^\s*(?:[-*+]|(?<number>\d+)[.)])\s+(?<text>.*)$/u
const INDENTED = /^\s+\S/u
const INDENT = /^\s*/u
const INLINE =
  /(?<code>`[^`]+`)|(?<bold>\*\*[^*]+\*\*)|(?<link>\[(?<label>[^\]]+)\]\((?<href>[^)\s]+)\))|(?<url>https?:\/\/[^\s<>)]+[^\s<>).,;:!?])/gu
const GITHUB_PULL = /github\.com\/[^/]+\/[^/]+\/(?:pull|issues)\/(?<number>\d+)/u
const GITHUB_COMPARE = /github\.com\/[^/]+\/[^/]+\/(?:compare|commits)\/(?<range>.+)$/u
const SCHEME = /^https?:\/\//u
const HTTP = /^https?:\/\//iu
const LOCAL = /^\/(?!\/)/u

/**
 * Renders the markdown GitHub release notes and the docs' assistant use: headings,
 * lists, paragraphs, code blocks, and inline code, bold, links and bare URLs.
 *
 * It builds React elements and never sets HTML, so text written elsewhere
 * cannot inject markup into the page. Links are kept when they are http(s), and
 * paths on this site only when `onLocalLink` opens them. Anything it does not
 * know is shown as plain text.
 */
export function Markdown({ source, onLocalLink }: { source: string; onLocalLink?: OpenLink }) {
  return <div className="md">{blocks(source, onLocalLink)}</div>
}

type OpenLink = (event: MouseEvent<HTMLAnchorElement>, path: string) => void

/** A list item's lines: the first is its text, the rest are indented under it. */
interface Item {
  /** The indent of a code block open inside the item, or null when none is open. */
  fence: string | null
  lines: string[]
}

/**
 * Takes a line that belongs to the list item above it: an indented line, or any line
 * of a code block open inside the item. False when the line ends the item.
 */
function continueItem(item: Item, line: string): boolean {
  const indent = INDENT.exec(line)?.[0] ?? ''
  if (item.fence !== null) {
    item.lines.push(line.startsWith(item.fence) ? line.slice(item.fence.length) : line.trim())
    if (line.trim().startsWith(FENCE)) {
      item.fence = null
    }
    return true
  }
  if (!INDENTED.test(line)) {
    return false
  }
  item.lines.push(line.trim())
  if (line.trim().startsWith(FENCE)) {
    item.fence = indent
  }
  return true
}

function list(items: Item[], start: number | null, key: number, onLocalLink?: OpenLink) {
  const content = items.map((item, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: the list is built once and never reorders.
    <li key={i}>
      {item.lines.length > 1
        ? blocks(item.lines.join('\n'), onLocalLink)
        : inlineParts(item.lines[0] ?? '', onLocalLink)}
    </li>
  ))
  if (start === null) {
    return <ul key={key}>{content}</ul>
  }
  // A list cut in two by a code block goes on counting where it stopped.
  return (
    <ol key={key} start={start === 1 ? undefined : start}>
      {content}
    </ol>
  )
}

function blocks(source: string, onLocalLink?: OpenLink): ReactNode[] {
  const out: ReactNode[] = []
  const inline = (text: string) => inlineParts(text, onLocalLink)
  let paragraph: string[] = []
  let items: Item[] = []
  // The number of an ordered list's first item, or null for a bulleted list.
  let start: number | null = null
  // The lines of an open code block, or null outside one.
  let code: string[] | null = null

  const flush = () => {
    if (paragraph.length) {
      out.push(<p key={out.length}>{inline(paragraph.join(' '))}</p>)
    }
    if (items.length) {
      out.push(list(items, start, out.length, onLocalLink))
    }
    paragraph = []
    items = []
  }
  const closeCode = (lines: string[]) => {
    out.push(
      <pre key={out.length}>
        <code>{lines.join('\n')}</code>
      </pre>
    )
    code = null
  }

  const takeCode = (line: string) => {
    if (!code) {
      return false
    }
    if (line.startsWith(FENCE)) {
      closeCode(code)
    } else {
      code.push(line)
    }
    return true
  }
  const takeItem = (line: string, isItem: boolean) => {
    const last = items.at(-1)
    // Inside a code block, a line that looks like a list item is still code.
    return Boolean(last && (last.fence !== null || !isItem) && continueItem(last, line))
  }
  const addItem = (text: string, number: number | null) => {
    // A numbered list right after a bulleted one is a list of its own.
    if (paragraph.length || (number === null) !== (start === null)) {
      flush()
    }
    if (!items.length) {
      start = number
    }
    items.push({ lines: [text], fence: null })
  }

  for (const line of source.replace(NEWLINE, '\n').split('\n')) {
    const listItem = LIST_ITEM.exec(line)?.groups
    if (takeCode(line) || takeItem(line, Boolean(listItem))) {
      continue
    }
    if (line.startsWith(FENCE)) {
      flush()
      code = []
      continue
    }
    const heading = HEADING.exec(line)?.groups?.text
    if (heading !== undefined) {
      flush()
      // Release notes sit under the release's own title, so every heading is a small one.
      out.push(<h3 key={out.length}>{inline(heading)}</h3>)
    } else if (listItem?.text !== undefined) {
      addItem(listItem.text, listItem.number ? Number(listItem.number) : null)
    } else if (line.trim()) {
      if (items.length) {
        flush()
      }
      paragraph.push(line.trim())
    } else {
      flush()
    }
  }
  // A code block nobody closed runs to the end of the notes.
  if (code) {
    closeCode(code)
  }
  flush()
  return out
}

/** GitHub writes pull requests and comparisons as full URLs. Show them the way GitHub does. */
function linkLabel(url: string) {
  const pull = GITHUB_PULL.exec(url)?.groups?.number
  if (pull) {
    return `#${pull}`
  }
  const range = GITHUB_COMPARE.exec(url)?.groups?.range
  if (range) {
    return range
  }
  return url.replace(SCHEME, '')
}

function link(label: string, href: string, key: number, onLocalLink?: OpenLink): ReactNode {
  if (HTTP.test(href)) {
    return (
      <a href={href} key={key}>
        {label}
      </a>
    )
  }
  if (onLocalLink && LOCAL.test(href)) {
    return (
      <a href={href} key={key} onClick={(event) => onLocalLink(event, href)}>
        {label}
      </a>
    )
  }
  return label
}

function inlineParts(text: string, onLocalLink?: OpenLink): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) {
      out.push(text.slice(last, match.index))
    }
    const { code, bold, label, href, url } = match.groups ?? {}
    const key = out.length
    if (code) {
      out.push(<code key={key}>{code.slice(1, -1)}</code>)
    } else if (bold) {
      out.push(<strong key={key}>{bold.slice(2, -2)}</strong>)
    } else if (label && href) {
      out.push(link(label, href, key, onLocalLink))
    } else if (url) {
      out.push(
        <a href={url} key={key}>
          {linkLabel(url)}
        </a>
      )
    }
    last = match.index + match[0].length
  }
  if (last < text.length) {
    out.push(text.slice(last))
  }
  return out
}
