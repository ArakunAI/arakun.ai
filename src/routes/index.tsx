import { createFileRoute, Link } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { HeroDemo } from '#/components/HeroDemo'
import { ProofBand, SpeedBars } from '#/components/home'
import { SiteLink } from '#/components/site-link'
import {
  AppShot,
  GetArakun,
  InstallBand,
  SessionRow,
  step,
  useLatest,
  useVisitorPlatform,
  Words,
} from '#/components/ui'
import { WorktreeSection } from '#/components/WorktreeScene'
import { docPath } from '#/docs-data'
import { organization, pageHead, softwareApplication, website } from '#/seo'
import { agents, benchmark, sessions, site } from '#/site'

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
                  <SiteLink href={docPath(agent.slug)}>{agent.name}</SiteLink>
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

      <ProofBand />

      <WorktreeSection>
        <div className="stack">
          <span className="mono-label eyebrow">Worktrees</span>
          <h2 className="h2">Side by side, never in each other's way.</h2>
          <p className="lead">
            Every session gets its own git worktree and branch. Agents edit, build and test at the
            same time, and none of them touches another's files.
          </p>
          <SiteLink className="go" href={docPath('projects-and-worktrees')}>
            How worktrees work
          </SiteLink>
        </div>
      </WorktreeSection>

      <section className="wrap section" data-reveal="" data-section="review">
        <div className="stack" style={{ maxWidth: 720 }}>
          <span className="mono-label eyebrow">Review</span>
          <h2 className="h2">Read every change before it lands.</h2>
          <p className="lead">
            A session's diff opens in a tab, next to the files it changed. Commit, open a pull
            request or merge from the same panel.
          </p>
          <SiteLink className="go" href={docPath('review-the-work')}>
            Review the work
          </SiteLink>
        </div>
        <div className="review-shot">
          <AppShot className="zoom" name="diff" sizes={ZOOM_SIZES} />
        </div>
      </section>

      <section className="wrap section split" data-reveal="" data-section="away">
        <div className="stack">
          <span className="mono-label eyebrow">While you are away</span>
          <h2 className="h2">It tells you what happened. Then it stops.</h2>
          <p className="lead">
            Every message names the agent, the place and the result. You get it in the Dynamic
            Island, in the Inbox and on your phone.
          </p>
          <SiteLink className="go" href={docPath('dynamic-island')}>
            The Dynamic Island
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

      <section className="wrap section split" data-reveal="" data-section="speed">
        <div className="stack">
          <span className="mono-label eyebrow">Native</span>
          <h2 className="h2">A Rust app, not a web page.</h2>
          <p className="lead">
            Arakun draws on the GPU. It opens in a third of a second and stays small with many
            terminals open.
          </p>
          <Link className="go" params={{ slug: benchmark.slug }} to="/blog/$slug">
            Read the benchmark
          </Link>
        </div>
        <div className="speed">
          <SpeedBars rows={benchmark.launch} title="Open a project" unit="ms" />
          <SpeedBars rows={benchmark.terminals} title="Memory with 10 terminals" unit="MiB" />
          <p className="speed-note">
            Arakun v{benchmark.version}, {benchmark.compared}, on {benchmark.setup}. Lower is
            better.
          </p>
        </div>
      </section>

      <InstallBand note="Linux supported · Windows in beta · macOS in beta" />
    </>
  )
}
