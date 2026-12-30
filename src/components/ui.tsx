import type { ComponentProps, CSSProperties, MouseEvent, ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { docPath } from '#/docs-path'
import { downloadPath } from '#/download-links'
import { currentLanguage } from '#/i18n'
import { latest as currentLatest } from '#/latest'
import { m } from '#/paraglide/messages'
import type { Platform } from '#/site'
import { installCommands, site } from '#/site'
import { intlLocales, localizePath } from '#/site-language'
import { platformSlugs, visitorPlatform } from '#/visitor-platform'

import { RaccoonSpot } from './raccoon-art'
import { SiteLink } from './site-link'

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

export type { Tone } from './session-row'
export { SessionRow, StatusPill } from './session-row'

/** Sets an element's place in the entrance stagger: `<p className="rise" style={step(2)}>`. */
export const step = (i: number, at = 0) => ({ '--i': i, '--at': `${at}ms` }) as CSSProperties

/**
 * A click handler that glides to the heading an "On this page" link names instead of
 * jumping. The heading's `scroll-margin-top` still applies, and the hash still updates so
 * the link can be shared.
 */
export function useGlideToHash() {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }
    const hash = decodeURIComponent(event.currentTarget.hash.slice(1))
    const heading = hash ? document.querySelector(`#${CSS.escape(hash)}`) : null
    if (!heading) {
      return
    }
    event.preventDefault()
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    heading.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    // A new history entry per click would make Back step through the outline.
    history.replaceState(history.state, '', `#${encodeURIComponent(hash)}`)
  }
}

/**
 * A number that counts up from zero the first time it scrolls into view (`countUps` in
 * src/site-client.ts). The server renders the final number, so it reads right without
 * JavaScript, and tabular figures keep its width, so nothing shifts. Digits are grouped
 * the page's way: 1,200 in English, 1.200 in Dutch.
 */
export function CountUp({ value, className }: { value: number; className?: string }) {
  return (
    <span className={className ? `count ${className}` : 'count'} data-count={value}>
      {new Intl.NumberFormat(intlLocales[currentLanguage()]).format(value)}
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
}: ComponentProps<'a'> & { tone?: ButtonTone }) {
  return <SiteLink className="btn" data-tone={tone} {...props} />
}

/**
 * The release the site offers: the newest on GitHub, or the one in `site.ts` if GitHub
 * cannot be reached. Use this, not `site.version`, for anything the visitor downloads.
 */
export const useLatest = currentLatest

/**
 * The visitor's system, for a form that asks about it. It is Linux on the server and until
 * hydration, which keeps the server and client markup equal. Download buttons don't need
 * it: CSS picks theirs (`GetArakun`).
 */
export function useVisitorPlatform(): Platform {
  const [platform, setPlatform] = useState<Platform>('Linux')
  useEffect(() => setPlatform(visitorPlatform()), [])
  return platform
}

/**
 * Downloads the release archive for a platform. The link goes through `/dl`
 * (src/pages/dl/[file].ts), which counts it on the server. The site's script tags the
 * click with its page part and celebrates it (`getArakun` in src/site-client.ts), so the
 * button needs no React in the browser.
 */
export function DownloadButton({
  platform,
  tone = 'primary',
  size,
  only,
  prefer,
}: {
  platform: Platform
  tone?: ButtonTone
  /** `lg` for the main call to action on a page. */
  size?: 'lg'
  /** Shown only to a visitor on this platform. */
  only?: boolean
  /** Amber for a visitor on this platform and plain for everyone else. */
  prefer?: boolean
}) {
  const latest = useLatest()
  return (
    <a
      className="btn"
      data-for={only ? platformSlugs[platform] : undefined}
      data-prefer={prefer ? platformSlugs[platform] : undefined}
      data-size={size}
      data-toast={m.download_toast({ version: latest.version, platform })}
      data-toast-label={m.download_toast_label()}
      data-tone={tone}
      href={downloadPath({ platform })}
      // A crawler that followed it would only count as a download.
      rel="nofollow"
    >
      {m.download_for({ platform })}
    </a>
  )
}

const platforms = Object.keys(platformSlugs) as Platform[]
const unixSlugs = platforms
  .filter((platform) => platform !== 'Windows')
  .map((platform) => platformSlugs[platform])
  .join(' ')

/**
 * The main way to get Arakun: the download and the install line on a computer. A phone
 * or tablet can't run either, so it gets a button that shares or copies the download
 * page's link for later instead. The page holds every platform's download, and CSS shows
 * the visitor's (`[data-for]`, `.get-touch`), so the first paint is already right.
 */
export function GetArakun() {
  return (
    <>
      <span className="get-desk">
        {platforms.map((platform) => (
          <DownloadButton key={platform} only platform={platform} size="lg" />
        ))}
        <InstallLine only={unixSlugs} />
        <InstallLine only={platformSlugs.Windows} shell="powershell" />
      </span>
      <button
        className="btn get-touch"
        data-share-title={m.get_share_title()}
        // The download page in the page's language, as the bar's link would open it.
        data-share-url={`${site.url}${localizePath('/download', currentLanguage())}`}
        data-size="lg"
        data-toast={m.get_link_copied()}
        data-toast-label={m.copied_label()}
        data-tone="primary"
        type="button"
      >
        {m.get_send_link()}
      </button>
    </>
  )
}

/**
 * The install command for a shell. The whole line copies it; the site's script does the
 * copying (`getArakun` in src/site-client.ts).
 */
export function InstallLine({
  shell = 'sh',
  only,
}: {
  shell?: keyof typeof installCommands
  /** The platforms whose visitors see the line, as slugs. Everyone when left out. */
  only?: string
}) {
  return (
    <button
      aria-label={m.install_copy()}
      className="il"
      data-command={installCommands[shell]}
      data-for={only}
      data-label-copied={m.install_copied()}
      data-label-copy={m.install_copy()}
      data-shell={shell}
      data-state="idle"
      data-toast={m.install_copied_toast()}
      data-toast-label={m.copied_label()}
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

/** The arakun command at work: a dev server in a terminal, its page, its output. */
export function CommandLines() {
  return (
    <div className="term ref-term">
      <i>$ </i>
      <b>arakun run</b> --port 5173 npm run dev
      {'\n'}
      <i>$ </i>
      <b>arakun browse</b> -s <u>localhost:5173</u>
      {'\n'}
      <i>$ </i>
      <b>arakun logs</b> 2 --until compiled
      {'\n'}
      <i>$ </i>
      <b>arakun shrink</b> -- npm test
      {'\n'}
      <i>$ </i>
      <b>arakun fetch</b> <u>https://example.com</u>
    </div>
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

/** A message with no placeholders, such as a question. */
type PlainMessage = typeof m.nav_docs

/** Questions that fold open, beside their heading. */
export function Questions({
  eyebrow,
  title,
  items,
  section,
}: {
  eyebrow: string
  title: string
  items: readonly { q: PlainMessage; a: () => string }[]
  section: string
}) {
  return (
    <section className="wrap section split faq" data-reveal="" data-section={section}>
      <div className="stack">
        <span className="mono-label eyebrow">{eyebrow}</span>
        <h2 className="h2">{title}</h2>
      </div>
      <div className="faq-list">
        {items.map((item) => (
          // In English on every page, so one question is one value in PostHog. The site's
          // script sends it when the question opens.
          <details data-question={item.q({}, { locale: 'en' })} key={item.q()}>
            <summary>{item.q()}</summary>
            <p>{item.a()}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

/**
 * Each capture also comes about 720 and 1440 pixels wide (cwebp -resize), so phones get a small one.
 * The captures are cropped 2 pixels on each side (cwebp -crop 2 1 2876 1798): older capture tools left a black
 * edge, and the crop keeps every size the same.
 */
const srcSet = (name: string) =>
  `/img/${name}-720.webp 719w, /img/${name}-1440.webp 1438w, /img/${name}.webp 2876w`

// As wide as .wrap's content at most: var(--page) less two gutters.
const SHOT_SIZES = '(min-width: 1440px) 1312px, 100vw'

/** Real captures of Arakun v0.41.0 with the demo project of tools/product-shots.sh in the app repo, taken with `arakun dev`. */
/** Each capture's alt text, as message functions: called at render, in the page's language. */
const shots = {
  app: { dark: m.shot_app_dark, light: m.shot_app_light },
  diff: { dark: m.shot_diff_dark, light: m.shot_diff_light },
  palette: { dark: m.shot_palette_dark, light: m.shot_palette_light },
  customize: { dark: m.shot_customize_dark, light: m.shot_customize_light },
}

export type ShotName = keyof typeof shots

const capture = (name: ShotName, mode: 'dark' | 'light') => ({
  src: `/img/${name}-${mode}.webp`,
  srcSet: srcSet(`${name}-${mode}`),
  alt: shots[name][mode](),
})

/**
 * A real capture of the app that tilts toward the pointer (`tiltShots` in
 * src/site-client.ts).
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
  const onDark = capture(name, theme === 'match' ? 'dark' : 'light')
  const onLight = capture(name, theme === 'match' ? 'light' : 'dark')
  const loading = eager ? 'eager' : 'lazy'
  // suppressHydrationWarning on the images: the script in __root marks them loaded before React hydrates.
  // An eager shot is the largest thing on the first screen: fetch it before the rest.
  const fetchPriority = eager ? 'high' : 'auto'
  return (
    <div className={className ? `shot ${className}` : 'shot'}>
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
  eager,
}: {
  name: ShotName
  x: number
  y: number
  w: number
  h: number
  /** For a tall part, such as a side panel, so it doesn't grow taller than the screen. */
  maxWidth?: number
  /** The first picture on the page is its largest paint: fetch it now, and first. */
  eager?: boolean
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
            fetchPriority={eager ? 'high' : 'auto'}
            height={1798}
            key={mode}
            loading={eager ? 'eager' : 'lazy'}
            // The part fills the frame, so the capture is drawn 1/w times as wide.
            sizes={`(min-width: 1440px) ${Math.round(1312 / w)}px, ${Math.round(100 / w)}vw`}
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
/** `peek`: a raccoon looks over the band's top edge, as at the end of a blog post. */
export function InstallBand({
  note,
  section = 'install-band',
  peek,
}: {
  note?: string
  peek?: boolean
  section?: string
}) {
  return (
    <div className="wrap section" data-reveal="" data-section={section}>
      <section className="ib" data-peek={peek ? 'true' : undefined}>
        {peek ? <RaccoonSpot className="ib-peek" size={64} /> : null}
        <div className="t">
          <h2 className="h2">{m.install_band_title()}</h2>
          <p className="lead">{m.install_band_lead({ license: site.license })}</p>
          {note ? <span className="note">{note}</span> : null}
        </div>
        <div className="a">
          <GetArakun />
          <SiteLink className="go" href={docPath('index')}>
            {m.install_band_docs()}
          </SiteLink>
        </div>
      </section>
    </div>
  )
}
