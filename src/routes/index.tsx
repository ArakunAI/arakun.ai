import { createFileRoute } from '@tanstack/react-router'
import { HeroDemo } from '#/components/HeroDemo'
import {
  AppShot,
  Eyebrow,
  GetArakun,
  InstallBand,
  Principle,
  SessionRow,
  step,
  useLatest,
  useVisitorPlatform,
  Words,
} from '#/components/ui'
import { organization, pageHead, softwareApplication, website } from '#/seo'
import { agents, pillars, sessions, site } from '#/site'

export const Route = createFileRoute('/')({
  head: () =>
    pageHead({
      path: '/',
      tabTitle: `${site.name} · ${site.line}`,
      title: site.name,
      description: site.description,
      jsonLd: [softwareApplication, website, organization],
    }),
  component: Home,
})

// The benefit first: site.line stays the tagline in titles, metadata and the docs.
const HEADLINE = 'Run your coding agents side by side.'

function Home() {
  const platform = useVisitorPlatform()
  const latest = useLatest()
  return (
    <>
      <section className="hero" data-section="hero">
        <div className="sky" />
        <div className="lit" />
        <div className="hero-in wrap">
          <div className="copy">
            <span className="mono-label eyebrow rise">Native app · Linux, Windows, macOS</span>
            <h1 className="display">
              <Words text={HEADLINE} />
            </h1>
            <p className="sub rise" style={step(0, 480)}>
              Each agent works in its own git worktree, so they never step on each other. Arakun
              shows what they do and tells you when one is done or needs you.
            </p>
            <div className="cta rise" style={step(1, 480)}>
              <GetArakun platform={platform} />
            </div>
            <ul aria-label="Works with" className="agents rise" style={step(2, 480)}>
              {agents.map((agent) => (
                <li key={agent.slug}>
                  <a href={`${site.docsUrl}/${agent.slug}`}>{agent.name}</a>
                </li>
              ))}
            </ul>
            <span className="meta rise" style={step(3, 480)}>
              v{latest.version} · {site.license} · free and open source
            </span>
          </div>
          <HeroDemo />
        </div>
      </section>

      <section className="wrap section" data-reveal="" data-section="app">
        <div className="stack" style={{ maxWidth: 720 }}>
          <Eyebrow label="The app" num="01" />
          <h2 className="h2">Many agents. One calm window.</h2>
          <p className="lead">
            Pick an agent and a model, write the task, and start. Arakun makes the worktree, runs
            the session and keeps the diff ready for review.
          </p>
        </div>
        <div style={{ marginTop: 'var(--spacing-12)' }}>
          <AppShot />
        </div>
      </section>

      <section className="wrap section grid-4" data-reveal="" data-section="pillars">
        {pillars.map((pillar, i) => (
          <Principle key={pillar.title} num={`0${i + 1}`} {...pillar} />
        ))}
      </section>

      <section className="wrap section split" data-reveal="" data-section="away">
        <div className="stack">
          <Eyebrow label="While you are away" num="02" />
          <h2 className="h2">It tells you what happened. Then it stops.</h2>
          <p className="lead" style={{ maxWidth: 480 }}>
            Every message names the agent, the place and the result. You get it in the Dynamic
            Island, in the Inbox and on your phone.
          </p>
        </div>
        <div className="feed">
          {sessions.map((session) => (
            <SessionRow key={session.text} {...session} />
          ))}
        </div>
      </section>

      <InstallBand note="Linux supported · Windows in beta · macOS in beta" />
    </>
  )
}
