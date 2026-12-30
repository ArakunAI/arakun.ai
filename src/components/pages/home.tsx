import type { CSSProperties, ReactNode } from 'react'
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
  Words,
} from '#/components/ui'
import { docPath } from '#/docs-path'
import { listIn } from '#/page-text'
import { m } from '#/paraglide/messages'
import { agents, benchmark, sessions, site } from '#/site'

// Message functions, called at render in the page's language.
const questions = [
  { q: m.home_faq_cost_q, a: () => m.home_faq_cost_a({ license: site.license }) },
  { q: m.home_faq_account_q, a: m.home_faq_account_a },
  {
    q: m.home_faq_agents_q,
    a: () => m.home_faq_agents_a({ agents: listIn(agents.map((agent) => agent.name)) }),
  },
  { q: m.home_faq_code_q, a: m.home_faq_code_a },
  { q: m.home_faq_systems_q, a: m.home_faq_systems_a },
]

// The crop shows the diff at about twice its size, so it needs the full-size capture.
const ZOOM_SIZES = '(min-width: 1440px) 2624px, 200vw'

/**
 * The home page. Astro renders it to HTML; the two parts that move come in as islands
 * (src/pages/index.astro), so the rest of the page ships no JavaScript.
 */
export function HomePage({
  demo,
  worktrees,
}: {
  /** The hero's app window. */
  demo: ReactNode
  /** The figure of the worktrees section. */
  worktrees: ReactNode
}) {
  return (
    <>
      <section className="hero" data-section="hero">
        <div className="hero-in wrap">
          <div className="hero-head">
            <h1 className="display">
              {/* The same line as site_line, the tagline in the footer, the link card and llms.txt. */}
              <Words text={m.home_headline()} />
            </h1>
            <div className="hero-side">
              <p className="sub rise" style={step(0, 480)}>
                {m.home_sub()}
              </p>
              <div className="cta rise" style={step(1, 480)}>
                <GetArakun />
              </div>
            </div>
          </div>
          {demo}
          <div className="hero-agents rise" style={step(2, 480)}>
            <span className="mono-label" id="works-with">
              {m.home_works_with()}
            </span>
            <ul aria-labelledby="works-with">
              {agents.map((agent) => (
                <li key={agent.slug}>
                  <SiteLink href={docPath(agent.slug)}>{agent.name}</SiteLink>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <ProofBand />

      <section className="section" data-section="worktrees">
        <div className="wrap split" data-reveal="">
          <div className="stack">
            <span className="mono-label eyebrow">{m.home_worktrees_eyebrow()}</span>
            <h2 className="h2">{m.home_worktrees_title()}</h2>
            <p className="lead">{m.home_worktrees_lead()}</p>
            <SiteLink className="go" href={docPath('projects-and-worktrees')}>
              {m.home_worktrees_link()}
            </SiteLink>
          </div>
          {worktrees}
        </div>
      </section>

      <section className="wrap section split" data-reveal="" data-section="review">
        <div className="stack">
          <span className="mono-label eyebrow">{m.home_review_eyebrow()}</span>
          <h2 className="h2">{m.home_review_title()}</h2>
        </div>
        <div className="stack">
          <p className="lead">{m.home_review_lead()}</p>
          <SiteLink className="go" href={docPath('review-the-work')}>
            {m.home_review_link()}
          </SiteLink>
        </div>
        <div className="wide review-shot">
          <AppShot className="zoom" name="diff" sizes={ZOOM_SIZES} />
        </div>
      </section>

      <section className="wrap section split" data-reveal="" data-section="command">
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

      <section className="wrap section split" data-reveal="" data-section="phone">
        <div className="stack">
          <span className="mono-label eyebrow">{m.home_phone_eyebrow()}</span>
          <h2 className="h2">{m.home_phone_title()}</h2>
          <p className="lead">{m.home_phone_lead()}</p>
          <SiteLink className="go" href={docPath('phone-remote')}>
            {m.home_phone_link()}
          </SiteLink>
        </div>
        <PhoneScene />
        <div className="wide grid-3">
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
          <SiteLink className="go" href={`/blog/${benchmark.slug}`}>
            {m.home_native_link()}
          </SiteLink>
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
