import { Link } from '@tanstack/react-router'
import {
  Check as CheckIcon,
  ChevronRight,
  CircleCheck,
  Copy,
  Info,
  Lightbulb,
  OctagonAlert,
  TriangleAlert,
} from 'lucide-static'
import type { MDXComponents } from 'mdx/types'
import type { ComponentProps, CSSProperties, ReactElement, ReactNode, RefObject } from 'react'
import {
  Children,
  createContext,
  Fragment,
  isValidElement,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { DocsComponent } from '#/docs-data'
import { DOCS_PATH } from '#/docs-data'

/**
 * The Mintlify components the docs use (src/docs-data.ts lists them), drawn in the
 * site's style. Mintlify's agent writes them, so they take Mintlify's props.
 */

const SCHEME = /^https?:\/\//u
const COPIED_MS = 1500

/** A lucide icon, as SVG markup from lucide-static or from the build (vite/docs.ts). */
export function Icon({ svg, className = '' }: { svg: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`dx-icon ${className}`}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: lucide's own SVG markup, fixed at build time.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}

/** A link inside the site stays in it; a docs page goes through the router. */
export function DocsLink({ href = '', children, ...props }: ComponentProps<'a'>) {
  if (href === DOCS_PATH || href.startsWith(`${DOCS_PATH}/`)) {
    const [path = '', hash] = href.split('#')
    const slug = path.slice(DOCS_PATH.length + 1)
    return slug ? (
      <Link hash={hash} params={{ _splat: slug }} to="/docs/$" {...props}>
        {children}
      </Link>
    ) : (
      // Exact, or every docs page would count as the docs home and get aria-current.
      <Link activeOptions={{ exact: true }} hash={hash} to="/docs" {...props}>
        {children}
      </Link>
    )
  }
  return SCHEME.test(href) ? (
    <a href={href} rel="noopener" target="_blank" {...props}>
      {children}
    </a>
  ) : (
    <a href={href} {...props}>
      {children}
    </a>
  )
}

type Tone = 'note' | 'tip' | 'warning' | 'danger' | 'check'
const toneIcon: Record<Tone, string> = {
  note: Info,
  tip: Lightbulb,
  warning: TriangleAlert,
  danger: OctagonAlert,
  check: CircleCheck,
}
function Callout({ tone, children }: { children: ReactNode; tone: Tone }) {
  return (
    <aside className="dx-callout" data-tone={tone}>
      <Icon className="dx-callout-icon" svg={toneIcon[tone]} />
      <div className="dx-callout-body">{children}</div>
    </aside>
  )
}
interface CalloutProps {
  children: ReactNode
}
const Note = ({ children }: CalloutProps) => <Callout tone="note">{children}</Callout>
const Tip = ({ children }: CalloutProps) => <Callout tone="tip">{children}</Callout>
const Warning = ({ children }: CalloutProps) => <Callout tone="warning">{children}</Callout>
const Danger = ({ children }: CalloutProps) => <Callout tone="danger">{children}</Callout>
const Check = ({ children }: CalloutProps) => <Callout tone="check">{children}</Callout>

/**
 * Puts a marker on the item `selector` finds in the box: the box gets `--mark-x`, `--mark-y`,
 * `--mark-w` and `--mark-h`, and the CSS draws the marker there. It glides from item to item
 * once it has been placed; the first place is set at once, so it doesn't fly in on load.
 */
export function useMarker(box: RefObject<HTMLElement | null>, selector: string, key: unknown) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` is the active item; the effect finds it in the DOM.
  useLayoutEffect(() => {
    const el = box.current
    if (!el) {
      return
    }
    const place = () => {
      const item = el.querySelector<HTMLElement>(selector)
      el.dataset.marked = item ? 'true' : 'false'
      if (item) {
        el.style.setProperty('--mark-x', `${item.offsetLeft}px`)
        el.style.setProperty('--mark-y', `${item.offsetTop}px`)
        el.style.setProperty('--mark-w', `${item.offsetWidth}px`)
        el.style.setProperty('--mark-h', `${item.offsetHeight}px`)
      }
    }
    place()
    const settle = requestAnimationFrame(() => {
      el.dataset.glide = 'true'
    })
    // Fonts load and the window resizes: the item moves without a new key.
    const resized = new ResizeObserver(place)
    resized.observe(el)
    return () => {
      cancelAnimationFrame(settle)
      resized.disconnect()
    }
  }, [box, selector, key])
}

function CopyButton({ target }: { target: RefObject<HTMLElement | null> }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      aria-label={copied ? 'Copied' : 'Copy'}
      className="dx-copy"
      data-copied={copied || undefined}
      onClick={async () => {
        await navigator.clipboard.writeText(target.current?.textContent ?? '')
        setCopied(true)
        setTimeout(() => setCopied(false), COPIED_MS)
      }}
      type="button"
    >
      <Icon svg={copied ? CheckIcon : Copy} />
    </button>
  )
}

/** Inside a CodeGroup, a block leaves its header to the group's tabs. */
const InCodeGroup = createContext(false)

type PreProps = ComponentProps<'pre'> & { 'data-lang'?: string; 'data-title'?: string }

/** A code block, with its title (```sh macOS) or language above it and a copy button. */
function Pre({
  'data-title': title,
  'data-lang': lang,
  className = '',
  children,
  ...props
}: PreProps) {
  const inGroup = useContext(InCodeGroup)
  const ref = useRef<HTMLPreElement>(null)
  const pre = (
    <pre className={`dx-pre ${className}`} ref={ref} {...props}>
      {children}
    </pre>
  )
  if (inGroup) {
    return pre
  }
  const label = title || (lang && lang !== 'text' ? lang : '')
  return (
    <div className="dx-code">
      <div className="dx-code-head">
        <span className="dx-code-title">{label}</span>
        <CopyButton target={ref} />
      </div>
      {pre}
    </div>
  )
}

/** Shiki hands back each block inside a fragment. */
function unwrap(node: ReactNode): ReactNode {
  return isValidElement<{ children: ReactNode }>(node) && node.type === Fragment
    ? unwrap(node.props.children)
    : node
}

/** One block per tab, named by each block's title. */
function CodeGroup({ children }: { children: ReactNode }) {
  const blocks = Children.toArray(children)
    .map(unwrap)
    .filter((node): node is ReactElement<PreProps> => isValidElement(node))
  const [active, setActive] = useState(0)
  // Only a tab the reader picks fades in; the first one is simply there.
  const [picked, setPicked] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null)
  useMarker(head, '[aria-selected="true"]', active)
  return (
    <div className="dx-code">
      <div className="dx-code-head dx-marked" ref={head} role="tablist">
        {blocks.map((block, index) => {
          const name = block.props['data-title'] ?? block.props['data-lang'] ?? `${index + 1}`
          return (
            <button
              aria-selected={index === active}
              className="dx-tab"
              key={name}
              onClick={() => {
                setActive(index)
                setPicked(true)
              }}
              role="tab"
              type="button"
            >
              {name}
            </button>
          )
        })}
        <CopyButton target={ref} />
      </div>
      {/* A new key per tab, so the panel plays its fade each time it changes. */}
      <div className={picked ? 'dx-panel' : undefined} key={active} ref={ref} role="tabpanel">
        <InCodeGroup.Provider value={true}>{blocks[active]}</InCodeGroup.Provider>
      </div>
    </div>
  )
}

function Tabs({ children }: { children: ReactNode }) {
  const tabs = Children.toArray(children).filter((node): node is ReactElement<TabProps> =>
    isValidElement(node)
  )
  const [active, setActive] = useState(0)
  // Only a tab the reader picks fades in; the first one is simply there.
  const [picked, setPicked] = useState(false)
  const head = useRef<HTMLDivElement>(null)
  useMarker(head, '[aria-selected="true"]', active)
  return (
    <div className="dx-tabs">
      <div className="dx-tabs-head dx-marked" ref={head} role="tablist">
        {tabs.map((tab, index) => (
          <button
            aria-selected={index === active}
            className="dx-tab"
            key={tab.props.title}
            onClick={() => {
              setActive(index)
              setPicked(true)
            }}
            role="tab"
            type="button"
          >
            {tab.props.title}
          </button>
        ))}
      </div>
      <div className={`dx-tabs-body${picked ? 'dx-panel' : ''}`} key={active} role="tabpanel">
        {tabs[active]}
      </div>
    </div>
  )
}
interface TabProps {
  children: ReactNode
  title: string
}
function Tab({ children }: TabProps) {
  return <>{children}</>
}

function Columns({ cols = 2, children }: { cols?: number; children: ReactNode }) {
  return (
    <div className="dx-columns" style={{ '--cols': cols } as CSSProperties}>
      {children}
    </div>
  )
}

function Card({
  title,
  href,
  icon,
  children,
}: {
  children?: ReactNode
  href?: string
  /** SVG markup: the build turns Mintlify's icon name into it. */
  icon?: string
  title: string
}) {
  const body = (
    <>
      <span className="dx-card-title">
        {icon ? <Icon className="dx-card-icon" svg={icon} /> : null}
        <span>{title}</span>
        {href ? <Icon className="dx-card-arrow" svg={ChevronRight} /> : null}
      </span>
      {children ? <span className="dx-card-body">{children}</span> : null}
    </>
  )
  return href ? (
    <DocsLink className="dx-card" href={href}>
      {body}
    </DocsLink>
  ) : (
    <div className="dx-card">{body}</div>
  )
}

function AccordionGroup({ children }: { children: ReactNode }) {
  return <div className="dx-accordions">{children}</div>
}
function Accordion({ title, children }: { children: ReactNode; title: string }) {
  return (
    <details className="dx-accordion">
      <summary>
        <Icon className="dx-chevron" svg={ChevronRight} />
        {title}
      </summary>
      <div className="dx-accordion-body">{children}</div>
    </details>
  )
}

function Steps({ children }: { children: ReactNode }) {
  return <ol className="dx-steps">{children}</ol>
}
function Step({ title, children }: { children: ReactNode; title: string }) {
  return (
    <li className="dx-step">
      <p className="dx-step-title">{title}</p>
      {children}
    </li>
  )
}

function Frame({ children, caption }: { caption?: string; children: ReactNode }) {
  return (
    <figure className="dx-frame">
      {children}
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  )
}

/** One flag or option: its name, type and whether it's required, then what it does. */
function ParamField({
  path,
  query,
  body,
  header,
  type,
  required,
  default: fallback,
  children,
}: {
  body?: string
  children?: ReactNode
  default?: string
  header?: string
  path?: string
  query?: string
  required?: boolean
  type?: string
}) {
  return (
    <div className="dx-param">
      <p className="dx-param-head">
        <code>{path ?? query ?? body ?? header}</code>
        {type ? <span className="dx-param-meta">{type}</span> : null}
        {required ? (
          <span className="dx-param-meta" data-required="true">
            required
          </span>
        ) : null}
        {fallback ? <span className="dx-param-meta">default: {fallback}</span> : null}
      </p>
      <div className="dx-param-body">{children}</div>
    </div>
  )
}

function Table(props: ComponentProps<'table'>) {
  return (
    <div className="dx-table">
      <table {...props} />
    </div>
  )
}

/** Headings get a "#" link beside them, so a reader can share a section. */
function anchored(Tag: 'h2' | 'h3') {
  return function Heading({ id, children, ...props }: ComponentProps<'h2'>) {
    return (
      <Tag className="anchored" id={id} {...props}>
        {id ? (
          <a aria-label="Link to this section" className="heading-anchor" href={`#${id}`}>
            #
          </a>
        ) : null}
        {children}
      </Tag>
    )
  }
}

// `satisfies` makes the build's list and this one agree: a missing component fails here.
const components = {
  Accordion,
  AccordionGroup,
  Card,
  Check,
  CodeGroup,
  Columns,
  Danger,
  Frame,
  Note,
  ParamField,
  Step,
  Steps,
  Tab,
  Tabs,
  Tip,
  Warning,
} satisfies Record<DocsComponent, unknown>

export const docsMdxComponents: MDXComponents = {
  a: DocsLink,
  h2: anchored('h2'),
  h3: anchored('h3'),
  pre: Pre,
  table: Table,
  ...components,
}
