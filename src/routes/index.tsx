import { createFileRoute, Link } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { HeroDemo } from '#/components/HeroDemo'
import { ProofBand, SpeedBars } from '#/components/home'
import { PhoneScene } from '#/components/PhoneScene'
import { SiteLink } from '#/components/site-link'
import {
  AppShot,
  CommandLines,
  GetArakun,
  InstallBand,
  Principle,
  Questions,
  SessionRow,
  step,
  useLatest,
  useVisitorPlatform,
  Words,
} from '#/components/ui'
import { WorktreeSection } from '#/components/WorktreeScene'
import { docPath } from '#/docs-data'
import { siteDescription } from '#/page-text'
import { m } from '#/paraglide/messages'
import { organization, pageHead, softwareApplication, website } from '#/seo'
import { agentList, agents, benchmark, sessions, site } from '#/site'

export const Route = createFileRoute('/')({
  head: () => {
    const title = `${site.name} · ${m.site_title()}`
    return pageHead({
      path: '/',
      tabTitle: title,
      title,
      description: siteDescription(),
      jsonLd: [softwareApplication(), website, organization],
    })
  },
  component: Home,
})

// Message functions, called at render in the page's language.
const questions = [
  { q: m.home_faq_cost_q, a: () => m.home_faq_cost_a({ license: site.license }) },
  { q: m.home_faq_account_q, a: m.home_faq_account_a },
  { q: m.home_faq_agents_q, a: () => m.home_faq_agents_a({ agents: agentList }) },
  { q: m.home_faq_code_q, a: m.home_faq_code_a },
  { q: m.home_faq_systems_q, a: m.home_faq_systems_a },
]

// The crop shows the diff at about twice its size, so it needs the full-size capture.
const ZOOM_SIZES = '(min-width: 1440px) 2624px, 200vw'

function Home() {
  const platform = useVisitorPlatform()
  const latest = useLatest()
  return (
    <>
      <section className="hero" data-section="hero">
        <div className="aurora">
          <i />
          <i />
        </div>
        <div className="sky" />
        <div className="lit" />
        <div className="hero-in wrap">
          <div className="copy">
            <span className="mono-label eyebrow rise">{m.home_eyebrow()}</span>
            <h1 className="display">
              {/* The same line as site_line, the tagline in the footer, the link card and llms.txt. */}
              <Words text={m.home_headline()} />
            </h1>
            <p className="sub rise" style={step(0, 480)}>
              {m.home_sub()}
            </p>
            <div className="cta rise" style={step(1, 480)}>
              <GetArakun platform={platform} />
            </div>
            <ul aria-label={m.home_works_with()} className="agents rise" style={step(2, 480)}>
              {agents.map((agent) => (
                <li key={agent.slug}>
                  <SiteLink href={docPath(agent.slug)}>{agent.name}</SiteLink>
                </li>
              ))}
            </ul>
            <span className="meta rise" style={step(3, 480)}>
              {m.home_meta({ version: latest.version, license: site.license })}
            </span>
          </div>
          <HeroDemo />
        </div>
      </section>

      <ProofBand />

      <WorktreeSection>
        <div className="stack">
          <span className="mono-label eyebrow">{m.home_worktrees_eyebrow()}</span>
          <h2 className="h2">{m.home_worktrees_title()}</h2>
          <p className="lead">{m.home_worktrees_lead()}</p>
          <SiteLink className="go" href={docPath('projects-and-worktrees')}>
            {m.home_worktrees_link()}
          </SiteLink>
        </div>
      </WorktreeSection>

      <section className="wrap section" data-reveal="" data-section="review">
        <div className="stack" style={{ maxWidth: 720 }}>
          <span className="mono-label eyebrow">{m.home_review_eyebrow()}</span>
          <h2 className="h2">{m.home_review_title()}</h2>
          <p className="lead">{m.home_review_lead()}</p>
          <SiteLink className="go" href={docPath('review-the-work')}>
            {m.home_review_link()}
          </SiteLink>
        </div>
        <div className="review-shot">
          <AppShot className="zoom" name="diff" sizes={ZOOM_SIZES} />
        </div>
      </section>

      <section className="wrap section split flip" data-reveal="" data-section="command">
        <div className="stack">
          <span className="mono-label eyebrow">{m.home_command_eyebrow()}</span>
          <h2 className="h2">{m.home_command_title()}</h2>
          <p className="lead">{m.home_command_lead()}</p>
          <SiteLink className="go" href={docPath('the-arakun-command')}>
            {m.home_command_link()}
          </SiteLink>
        </div>
        <CommandLines />
      </section>

      <section className="wrap section split" data-reveal="" data-section="away">
        <div className="stack">
          <span className="mono-label eyebrow">{m.home_away_eyebrow()}</span>
          <h2 className="h2">{m.home_away_title()}</h2>
          <p className="lead">{m.home_away_lead()}</p>
          <SiteLink className="go" href={docPath('dynamic-island')}>
            {m.home_away_link()}
          </SiteLink>
        </div>
        <div className="feed">
          {sessions.map((session, i) => (
            <div className="feed-in" key={session.text} style={{ '--i': i } as CSSProperties}>
              <SessionRow {...session} />
            </div>
          ))}
        </div>
      </section>

      <section className="wrap section" data-reveal="" data-section="phone">
        <div className="split flip">
          <div className="stack">
            <span className="mono-label eyebrow">{m.home_phone_eyebrow()}</span>
            <h2 className="h2">{m.home_phone_title()}</h2>
            <p className="lead">{m.home_phone_lead()}</p>
            <SiteLink className="go" href={docPath('phone-remote')}>
              {m.home_phone_link()}
            </SiteLink>
          </div>
          <PhoneScene />
        </div>
        <div className="grid-3" style={{ marginTop: 'var(--spacing-12)' }}>
          <Principle
            body={m.home_phone_local_body()}
            num={m.home_phone_local_num()}
            title={m.home_phone_local_title()}
          />
          <Principle
            body={m.home_phone_tailscale_body()}
            num={m.home_phone_tailscale_num()}
            title={m.home_phone_tailscale_title()}
          />
          <Principle
            body={m.home_phone_relay_body()}
            num={m.home_phone_relay_num()}
            title={m.home_phone_relay_title()}
          />
        </div>
      </section>

      <section className="wrap section split" data-reveal="" data-section="speed">
        <div className="stack">
          <span className="mono-label eyebrow">{m.home_native_eyebrow()}</span>
          <h2 className="h2">{m.home_native_title()}</h2>
          <p className="lead">{m.home_native_lead()}</p>
          <Link className="go" params={{ slug: benchmark.slug }} to="/blog/$slug">
            {m.home_native_link()}
          </Link>
        </div>
        <div className="speed">
          <SpeedBars rows={benchmark.launch} title={m.home_speed_open()} unit="ms" />
          <SpeedBars rows={benchmark.terminals} title={m.home_speed_memory()} unit="MiB" />
          <p className="speed-note">
            {m.home_speed_note({
              version: benchmark.version,
              compared: m.benchmark_compared(),
              setup: m.benchmark_setup(),
            })}
          </p>
        </div>
      </section>

      <Questions
        eyebrow={m.home_faq_eyebrow()}
        items={questions}
        section="faq"
        title={m.home_faq_title()}
      />

      <InstallBand note={m.home_install_note()} />
    </>
  )
}
