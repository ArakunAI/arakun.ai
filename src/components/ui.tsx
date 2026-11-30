import { getRouteApi, Link, useNavigate } from '@tanstack/react-router'
import type { ComponentProps, CSSProperties, MouseEvent, PointerEvent, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { sectionOf, track } from '#/analytics'
import { DOCS_PATH, docPath } from '#/docs-data'
import { downloadPath } from '#/download-links'
import type { Platform } from '#/site'
import { installCommands, site } from '#/site'
import { useCelebrate } from './celebrate-context'

const SCHEME = /^https?:\/\//u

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

export type Tone = 'success' | 'error' | 'attention' | 'draft' | 'accent'

/** A headline whose words rise into place one after another on entrance. */
export function Words({ text }: { text: string }) {
  return (
    <span className="words">
      {text.split(' ').map((word, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the words never move, and the same word can appear twice.
        <span key={i}>
          <span className="w">
            <span style={{ '--i': i } as CSSProperties}>{word}</span>
          </span>{' '}
        </span>
      ))}
    </span>
  )
}

/** Sets an element's place in the entrance stagger: `<p className="rise" style={step(2)}>`. */
export const step = (i: number, at = 0) => ({ '--i': i, '--at': `${at}ms` }) as CSSProperties

/**
 * A click handler that glides to the heading an "On this page" link names instead of
 * jumping. It goes through the router: the router scrolls to the hash after every change
 * of location, and its own scroll is instant unless told otherwise. The heading's
 * `scroll-margin-top` still applies, and the hash still updates so the link can be shared.
 */
export function useGlideToHash() {
  const navigate = useNavigate()
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }
    const hash = decodeURIComponent(event.currentTarget.hash.slice(1))
    if (!hash) {
      return
    }
    event.preventDefault()
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    navigate({
      to: '.',
      hash,
      search: (prev) => prev,
      // A new history entry per click would make Back step through the outline.
      replace: true,
      resetScroll: false,
      hashScrollIntoView: { behavior: reduce ? 'auto' : 'smooth', block: 'start' },
    })
  }
}

const COUNT_FOR = 1100

/**
 * A number that counts up from zero the first time it scrolls into view. The server
 * renders the final number, so it reads right without JavaScript, and tabular figures keep
 * its width, so nothing shifts. It does not count when it is already on screen at load,
 * or when the visitor asks for reduced motion.
 */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    const box = el.getBoundingClientRect()
    if (box.top < innerHeight && box.bottom > 0) {
      return
    }
    // Off screen, so nobody sees it drop to zero before it counts.
    el.textContent = '0'
    let frame = 0
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          return
        }
        seen.disconnect()
        const start = performance.now()
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / COUNT_FOR)
          // Ease out, so it slows into the final number.
          el.textContent = String(Math.round(value * (1 - (1 - t) ** 3)))
          if (t < 1) {
            frame = requestAnimationFrame(tick)
          }
        }
        frame = requestAnimationFrame(tick)
      },
      { threshold: 0.6 }
    )
    seen.observe(el)
    return () => {
      seen.disconnect()
      cancelAnimationFrame(frame)
      el.textContent = String(value)
    }
  }, [value])
  return (
    <span className={className ? `count ${className}` : 'count'} ref={ref}>
      {value}
    </span>
  )
}

/** A short label above a heading. `fact` is a real, current value about the page, such as the version. */
export function Eyebrow({ label, fact }: { label: string; fact?: ReactNode }) {
  return (
    <div className="eb mono-label">
      <span>{label}</span>
      {fact ? <span className="f">{fact}</span> : null}
    </div>
  )
}

type ButtonTone = 'primary' | 'secondary' | 'ghost'

/** A button that goes to another page of the site. */
export function ButtonLink({
  tone = 'primary',
  ...props
}: ComponentProps<typeof Link> & { tone?: ButtonTone }) {
  return <Link className="btn" data-tone={tone} {...props} />
}

const MAC = /Macintosh/u
// Firefox says "Linux aarch64". Chrome always says x86_64, so arm64 there gets the x86_64 button.
const LINUX_ARM = /Linux (?:aarch64|arm64)/u

const root = getRouteApi('__root__')

/**
 * The release the site offers: the newest on GitHub, or the one in `site.ts` if GitHub
 * cannot be reached. Use this, not `site.version`, for anything the visitor downloads.
 */
export const useLatest = () => root.useLoaderData()

/**
 * The download that suits the visitor: macOS on a Mac, Linux arm64 when the browser
 * says so, Linux everywhere else.
 * The server can't see the visitor's OS, so the page renders Linux first and
 * switches after hydration, which also keeps the server and client markup equal.
 */
export function useVisitorPlatform(): Platform {
  const [platform, setPlatform] = useState<Platform>('Linux')
  useEffect(() => {
    // iPads also say "Macintosh"; touch support tells them apart.
    if (MAC.test(navigator.userAgent) && navigator.maxTouchPoints < 2) {
      setPlatform('macOS')
    } else if (LINUX_ARM.test(navigator.userAgent)) {
      setPlatform('Linux arm64')
    }
  }, [])
  return platform
}

/**
 * Tells `/dl` which part of the page the click came from, so the server's count says
 * so. It is set as the click happens, because the page part is only known in the DOM.
 */
export function tagSection(link: HTMLAnchorElement) {
  const section = sectionOf(link)
  link.search = section ? `from=${section}` : ''
}

/**
 * Downloads the release archive for a platform and celebrates the click. The link goes
 * through `/dl` (src/routes/dl.$file.ts), which counts it on the server.
 */
export function DownloadButton({
  platform,
  tone = 'primary',
  size,
}: {
  platform: Platform
  tone?: ButtonTone
  /** `lg` for the main call to action on a page. */
  size?: 'lg'
}) {
  const celebrate = useCelebrate()
  const latest = useLatest()
  return (
    <a
      className="btn"
      data-size={size}
      data-tone={tone}
      href={downloadPath({ platform })}
      onClick={(e) => {
        tagSection(e.currentTarget)
        celebrate(
          e.currentTarget,
          {
            text: `Arakun ${latest.version} for ${platform} is downloading.`,
            label: 'Downloading',
            tone: 'attention',
          },
          48
        )
      }}
      // A crawler that followed it would only count as a download.
      rel="nofollow"
    >
      Download for {platform}
    </a>
  )
}

/**
 * The main way to get Arakun: the download and the install line on a computer. A phone
 * or tablet can't run either, so it gets a button that shares or copies the download
 * page's link for later instead. CSS picks one (`.get-touch`), so the first paint is
 * already right and nothing moves after hydration.
 */
export function GetArakun({ platform }: { platform: Platform }) {
  const celebrate = useCelebrate()
  const url = `${site.url}/download`
  return (
    <>
      <span className="get-desk">
        <DownloadButton platform={platform} size="lg" />
        <InstallLine />
      </span>
      <button
        className="btn get-touch"
        data-size="lg"
        data-tone="primary"
        onClick={async (e) => {
          const button = e.currentTarget
          const section = sectionOf(button)
          if (navigator.share) {
            try {
              await navigator.share({ title: `Download ${site.name}`, url })
              track('download link saved', { method: 'share', section })
            } catch {
              // The visitor closed the share sheet.
            }
            return
          }
          navigator.clipboard?.writeText(url).catch(() => {
            // The browser can refuse the clipboard; the download page is one tap away in the bar.
          })
          track('download link saved', { method: 'copy', section })
          celebrate(
            button,
            { text: 'Link copied. Open it on your computer.', label: 'Copied', tone: 'success' },
            24
          )
        }}
        type="button"
      >
        Send the link to your computer
      </button>
    </>
  )
}

export function StatusPill({ tone = 'success', label }: { tone?: Tone; label: string }) {
  return (
    <span className="pill" data-tone={tone}>
      {label}
    </span>
  )
}

/** The install command for a shell. The whole line copies it. */
export function InstallLine({ shell = 'sh' }: { shell?: keyof typeof installCommands }) {
  const celebrate = useCelebrate()
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  return (
    <button
      aria-label={copied ? 'Install command copied' : 'Copy the install command'}
      className="il"
      data-state={copied ? 'copied' : 'idle'}
      onClick={(e) => {
        const section = sectionOf(e.currentTarget)
        // Counted only once the copy worked. The browser can refuse the clipboard; the
        // command is still on screen to copy by hand.
        navigator.clipboard
          ?.writeText(installCommands[shell])
          .then(() => track('install command copied', { shell, section }))
          .catch(() => undefined)
        setCopied(true)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setCopied(false), 2600)
        celebrate(
          e.currentTarget,
          {
            text: 'Install command copied. Paste it in a terminal.',
            label: 'Copied',
            tone: 'success',
          },
          24
        )
      }}
      type="button"
    >
      {shell === 'sh' || shell === 'server' ? (
        <code>
          <span className="p">$ </span>curl -fsSL{' '}
          <span className="u">{shell === 'sh' ? site.installUrl : site.installServerUrl}</span> | sh
        </code>
      ) : (
        <code>
          <span className="p">&gt; </span>irm <span className="u">{site.installUrl}.ps1</span> | iex
        </code>
      )}
      <svg aria-hidden="true" className="c" fill="none" height="16" viewBox="0 0 24 24" width="16">
        <rect
          height="12"
          rx="3"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.75"
          width="12"
          x="9"
          y="9"
        />
        <path
          d="M15 9V6a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h3"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.75"
        />
      </svg>
      <svg aria-hidden="true" className="ok" fill="none" height="16" viewBox="0 0 24 24" width="16">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.75"
        />
      </svg>
    </button>
  )
}

export function Principle({ num, title, body }: { num: string; title: string; body: string }) {
  return (
    <article className="pr">
      <span className="n">{num}</span>
      <h3>{title}</h3>
      <p>{body}</p>
    </article>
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

/**
 * Each capture also comes about 720 and 1440 pixels wide (cwebp -resize), so phones get a small one.
 * The captures are cropped 2 pixels on each side (cwebp -crop 2 1 2876 1798): the capture tool leaves a black edge.
 */
const srcSet = (name: string) =>
  `/img/${name}-720.webp 719w, /img/${name}-1440.webp 1438w, /img/${name}.webp 2876w`

// As wide as .wrap's content at most: var(--page) less two gutters.
const SHOT_SIZES = '(min-width: 1280px) 1152px, 100vw'

/** Real captures of Arakun v0.23.0 with the demo project of tools/product-shots.sh in the app repo, taken with `arakun dev`. */
const shots = {
  app: {
    dark: 'Arakun in the Arakun Black palette: a finished Claude Code session that added rate limiting, with the four files it changed in the Changes panel.',
    light:
      'Arakun in light mode: a finished Claude Code session that added rate limiting, with the four files it changed in the Changes panel.',
  },
  diff: {
    dark: 'A file diff in a tab of its own in dark mode, next to the Changes list with the lines added and removed per file and the Commit button.',
    light:
      'A file diff in a tab of its own in light mode, next to the Changes list with the lines added and removed per file and the Commit button.',
  },
  palette: {
    dark: 'The palette open over the app in dark mode, listing commands with their shortcuts and filters for sessions, GitHub, files and memory.',
    light:
      'The palette open over the app in light mode, listing commands with their shortcuts and filters for sessions, GitHub, files and memory.',
  },
  customize: {
    dark: 'The Customize panel beside a diff in dark mode, with the color schemes, contrast, grays and diff colors.',
    light:
      'The Customize panel beside a diff in light mode, with the color schemes, contrast, grays and diff colors.',
  },
}

export type ShotName = keyof typeof shots

const capture = (name: ShotName, mode: 'dark' | 'light') => ({
  src: `/img/${name}-${mode}.webp`,
  srcSet: srcSet(`${name}-${mode}`),
  alt: shots[name][mode],
})

/**
 * A real capture of the app that tilts toward the pointer.
 * `theme="match"` follows the page theme; `"opposite"` shows the other one.
 */
export function AppShot({
  name = 'app',
  theme = 'match',
  eager = false,
  sizes = SHOT_SIZES,
  className,
}: {
  name?: ShotName
  /** Extra classes on the frame, such as `zoom` for a crop that scrolls in. */
  className?: string
  theme?: 'match' | 'opposite'
  eager?: boolean
  /** The `sizes` of the images, for a capture narrower than the page. */
  sizes?: string
}) {
  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    const box = el.getBoundingClientRect()
    el.style.setProperty('--ry', `${((e.clientX - box.left) / box.width - 0.5) * 5}deg`)
    el.style.setProperty('--rx', `${(0.5 - (e.clientY - box.top) / box.height) * 4}deg`)
  }
  const rest = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty('--rx', '0deg')
    e.currentTarget.style.setProperty('--ry', '0deg')
  }
  const onDark = capture(name, theme === 'match' ? 'dark' : 'light')
  const onLight = capture(name, theme === 'match' ? 'light' : 'dark')
  const loading = eager ? 'eager' : 'lazy'
  // suppressHydrationWarning on the images: the script in __root marks them loaded before React hydrates.
  // An eager shot is the largest thing on the first screen: fetch it before the rest.
  const fetchPriority = eager ? 'high' : 'auto'
  return (
    <div
      className={className ? `shot ${className}` : 'shot'}
      onPointerLeave={rest}
      onPointerMove={tilt}
    >
      <img
        alt={onDark.alt}
        className="only-dark"
        fetchPriority={fetchPriority}
        height={1798}
        loading={loading}
        sizes={sizes}
        src={onDark.src}
        srcSet={onDark.srcSet}
        suppressHydrationWarning
        width={2876}
      />
      <img
        alt={onLight.alt}
        className="only-light"
        fetchPriority={fetchPriority}
        height={1798}
        loading={loading}
        sizes={sizes}
        src={onLight.src}
        srcSet={onLight.srcSet}
        suppressHydrationWarning
        width={2876}
      />
    </div>
  )
}

/**
 * A part of a real capture, at the size it has in the app or larger. `x`, `y`, `w` and `h`
 * are fractions of the capture: where the part starts and how much of it shows.
 */
export function ShotCrop({
  name,
  x,
  y,
  w,
  h,
  maxWidth,
}: {
  name: ShotName
  x: number
  y: number
  w: number
  h: number
  /** For a tall part, such as a side panel, so it doesn't grow taller than the screen. */
  maxWidth?: number
}) {
  const style = {
    '--x': x,
    '--y': y,
    '--w': w,
    aspectRatio: `${(w * 2876).toFixed(0)} / ${(h * 1798).toFixed(0)}`,
    maxWidth,
  } as CSSProperties
  return (
    <div className="crop" style={style}>
      {(['dark', 'light'] as const).map((mode) => {
        const shot = capture(name, mode)
        return (
          <img
            alt={shot.alt}
            className={mode === 'dark' ? 'only-dark' : 'only-light'}
            height={1798}
            key={mode}
            loading="lazy"
            // The part fills the frame, so the capture is drawn 1/w times as wide.
            sizes={`(min-width: 1280px) ${Math.round(1152 / w)}px, ${Math.round(100 / w)}vw`}
            src={shot.src}
            srcSet={shot.srcSet}
            suppressHydrationWarning
            width={2876}
          />
        )
      })}
    </div>
  )
}

export function PageHeader({
  fact,
  label,
  title,
  lead,
}: {
  fact?: ReactNode
  label: string
  title: string
  lead: string
}) {
  return (
    <header className="ph wrap">
      <div className="rise">
        <Eyebrow fact={fact} label={label} />
      </div>
      <h1>
        <Words text={title} />
      </h1>
      <p className="rise" style={step(0, 380)}>
        {lead}
      </p>
    </header>
  )
}

/** The closing call to install, above the footer on inner pages. */
/** `section`: the name events from the band carry, so a download can say which page part led to it. */
export function InstallBand({
  note,
  section = 'install-band',
}: {
  note?: string
  section?: string
}) {
  const platform = useVisitorPlatform()
  return (
    <div className="wrap section" data-reveal="" data-section={section}>
      <section className="ib">
        <div className="t">
          <h2 className="h2">Install Arakun</h2>
          <p className="lead">One line in a terminal. Free and open source under {site.license}.</p>
          {note ? <span className="note">{note}</span> : null}
        </div>
        <div className="a">
          <GetArakun platform={platform} />
          <DocsLink className="go" href={docPath('index')}>
            Read the docs
          </DocsLink>
        </div>
      </section>
    </div>
  )
}
