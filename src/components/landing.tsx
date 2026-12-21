import type { ReactNode } from 'react'
import { SiteLink } from '#/components/site-link'
import { InstallBand, InstallLine, PageHeader, ShotCrop, useGlideToHash } from '#/components/ui'
import type { LandingKey, LandingPage, LandingSection, LandingStep } from '#/landing-pages'
import { landingPage, landingPages, plain } from '#/landing-pages'
import { installCommands, pages } from '#/site'

/** `code`, [a link](/path) and **bold** in a text, as elements. */
const INLINE = /`(?<code>[^`]+)`|\[(?<label>[^\]]+)\]\((?<href>[^)]+)\)|\*\*(?<bold>[^*]+)\*\*/gu

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let at = 0
  for (const match of text.matchAll(INLINE)) {
    out.push(text.slice(at, match.index))
    const { code, label, href, bold } = match.groups ?? {}
    if (code) {
      out.push(<code key={match.index}>{code}</code>)
    } else if (label && href) {
      out.push(
        <SiteLink href={href} key={match.index}>
          {label}
        </SiteLink>
      )
    } else {
      out.push(<strong key={match.index}>{bold}</strong>)
    }
    at = match.index + match[0].length
  }
  out.push(text.slice(at))
  return out
}

/** The structured data of a page's questions, from the same text the page shows. */
export function faqJsonLd(page: LandingPage) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: page.faq.map((item) => ({
      '@type': 'Question',
      name: plain(item.q),
      acceptedAnswer: { '@type': 'Answer', text: plain(item.a) },
    })),
  }
}

function Command({ code }: { code: string }) {
  if (code === 'install') {
    return <InstallLine />
  }
  if (code === installCommands.server) {
    return <InstallLine shell="server" />
  }
  return (
    <pre className="lp-code">
      <code>{code}</code>
    </pre>
  )
}

function Steps({ steps }: { steps: LandingStep[] }) {
  return (
    <ol className="lp-steps">
      {steps.map((step) => (
        <li key={step.title}>
          <h3>{step.title}</h3>
          <p>{inline(step.body)}</p>
          {step.code ? <Command code={step.code} /> : null}
        </li>
      ))}
    </ol>
  )
}

function Section({ section }: { section: LandingSection }) {
  const { shot } = section
  return (
    <section id={section.id}>
      <h2>{section.title}</h2>
      {section.paragraphs?.map((text) => (
        <p key={text}>{inline(text)}</p>
      ))}
      {section.list ? (
        <ul>
          {section.list.map((text) => (
            <li key={text}>{inline(text)}</li>
          ))}
        </ul>
      ) : null}
      {section.code ? <Command code={section.code} /> : null}
      {section.steps ? <Steps steps={section.steps} /> : null}
      {section.after?.map((text) => (
        <p key={text}>{inline(text)}</p>
      ))}
      {shot ? (
        <figure className="lp-shot">
          <ShotCrop {...shot} />
        </figure>
      ) : null}
    </section>
  )
}

/** The pages that go with this one, so a visitor can move between the four. */
function Related({ current }: { current: LandingKey }) {
  return (
    <section id="related">
      <h2>Related</h2>
      <ul>
        {landingPages
          .filter((page) => page.key !== current)
          .map((page) => (
            <li key={page.key}>
              <SiteLink href={pages[page.key].path}>{pages[page.key].label}</SiteLink>
            </li>
          ))}
      </ul>
    </section>
  )
}

/**
 * A page for something people search for about Claude Code. Its text is in
 * src/landing-pages.ts, which the Markdown copy reads too.
 */
export function LandingPageView({ pageKey }: { pageKey: LandingKey }) {
  const content = landingPage(pageKey)
  const page = pages[pageKey]
  const glideToHash = useGlideToHash()
  const entries = [
    ...content.sections.map((section) => ({ id: section.id, title: section.title })),
    { id: 'questions', title: 'Questions' },
  ]
  return (
    <>
      <PageHeader label={page.label} lead={page.lead} title={page.title} />
      <div className="wrap ref">
        <nav aria-label="On this page" className="ftoc lp-toc">
          <span className="mono-label">On this page</span>
          {entries.map((entry) => (
            <a href={`#${entry.id}`} key={entry.id} onClick={glideToHash}>
              {entry.title}
            </a>
          ))}
        </nav>
        <article className="lp">
          {content.sections.map((section) => (
            <Section key={section.id} section={section} />
          ))}
          <section className="lp-faq" id="questions">
            <h2>Questions</h2>
            {content.faq.map((item) => (
              <details key={item.q}>
                <summary>{plain(item.q)}</summary>
                <p>{inline(item.a)}</p>
              </details>
            ))}
          </section>
          <Related current={pageKey} />
          <p className="lp-note">
            Arakun is an independent project. It is not affiliated with, endorsed by or sponsored by
            Anthropic or OpenAI. Claude and Claude Code are Anthropic’s names, and Codex is
            OpenAI’s.
          </p>
        </article>
      </div>
      <InstallBand section="install-band" />
    </>
  )
}
