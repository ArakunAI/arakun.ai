import { createFileRoute, Link } from '@tanstack/react-router'
import { authors } from '#/blog-data'
import { LocalTime, ShipLog } from '#/components/about'
import { Avatar } from '#/components/blog'
import { InstallBand, PageHeader } from '#/components/ui'
import type { Release } from '#/releases'
import { getReleases } from '#/releases'
import { innerPageHead } from '#/seo'
import { pages, site } from '#/site'

const page = pages.about

export const Route = createFileRoute('/about')({
  loader: () => getReleases(),
  head: () => innerPageHead(page),
  component: About,
})

/**
 * The bios here are longer than the blog's. Photos, roles and links come from the blog
 * authors, so both pages show the same people the same way.
 */
const team = [
  {
    author: authors['karlo-aldrete'],
    place: 'Mexico',
    timeZone: 'America/Mexico_City',
    email: site.teamEmails['karlo-aldrete'],
    bio: 'Karlo started Arakun. He decides what it does next and talks to the people who use it. He thinks software should work while you sleep. He stays up to check.',
  },
  {
    author: authors['rik-visser'],
    place: 'Netherlands',
    timeZone: 'Europe/Amsterdam',
    email: site.teamEmails['rik-visser'],
    bio: 'Rik builds much of Arakun: the Rust app, the website and the docs. He is Dutch, so his sentences are short. Every page on this site got past him.',
  },
]

const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' })

/** The day of the first stable release, or undefined when GitHub could not be reached. */
function firstRelease(releases: Release[]) {
  const dates = releases
    .filter((release) => !release.prerelease)
    .map((release) => release.publishedAt)
    .filter((date) => date !== null)
    .sort()
  const first = dates.at(0)
  return first ? day.format(new Date(first)) : undefined
}

function About() {
  const releases = Route.useLoaderData()
  const since = firstRelease(releases)

  return (
    <>
      <PageHeader {...page} fact={since ? `Since ${since}` : undefined} />

      <section className="wrap section about-story" data-reveal="" data-section="story">
        <div className="stack">
          <span className="mono-label eyebrow">Why</span>
          <h2 className="h2">It got messy fast.</h2>
        </div>
        <div className="about-prose">
          <p>
            We met in October 2026, in the PostHog developer community. We both ran coding agents
            all day, and soon several at once.
          </p>
          <p>
            Then it got messy. Terminal tabs everywhere. Two agents editing the same file. A
            different app for every agent.
          </p>
          <p>
            We wanted one fast, native window where every agent gets its own git worktree, and
            nobody can lock you in. We could not find it, so we built it.
          </p>
        </div>
      </section>

      <section className="wrap section" data-reveal="" data-section="team">
        <div className="stack">
          <span className="mono-label eyebrow">Team</span>
          <h2 className="h2">Two people, an ocean apart.</h2>
          <p className="lead">Between Mexico and the Netherlands, one of us is usually awake.</p>
        </div>
        <div className="about-team">
          {team.map(({ author, place, timeZone, email, bio }) => (
            <article className="about-person" key={author.id}>
              <div className="top">
                <Avatar author={author} size="lg" />
                <div className="who">
                  <h3>{author.name}</h3>
                  <span className="mono-label">
                    {author.role} · {place}
                  </span>
                  <LocalTime timeZone={timeZone} />
                </div>
              </div>
              <p>{bio}</p>
              <div className="links">
                <a href={`mailto:${email}`}>{email}</a>
                {author.links.map((link) => (
                  <a href={link.url} key={link.url}>
                    {link.label}
                  </a>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="wrap section about-ship" data-reveal="" data-section="ship-log">
        <div className="stack">
          <span className="mono-label eyebrow">Ship log</span>
          <h2 className="h2">We ship most days.</h2>
          <p className="lead">
            Every dot is a release of the app. Point at one to see what changed.
          </p>
        </div>
        <ShipLog releases={releases} />
      </section>

      <section className="wrap section about-build" data-reveal="" data-section="build">
        <div className="stack">
          <span className="mono-label eyebrow">Open source</span>
          <h2 className="h2">Build it with us.</h2>
          <p className="lead">
            All of Arakun is on GitHub under {site.license}. Read the code, report a bug or send a
            pull request.
          </p>
          <div className="links">
            <a href={site.githubUrl}>Source on GitHub</a>
            <a href={site.issuesUrl}>Issues</a>
            <a href={site.contributingUrl}>Contributing guide</a>
            <a href={site.licenseUrl}>License</a>
          </div>
        </div>
        <ul className="about-facts">
          <li>
            <b>Your code stays yours.</b> Arakun never sends your code, your prompts or the replies.{' '}
            <Link to="/privacy">What we collect</Link>
          </li>
          <li>
            <b>Questions about the app?</b>{' '}
            <Link search={{ topic: 'help' }} to="/contact">
              Ask us
            </Link>{' '}
            or write to <a href={`mailto:${site.supportEmail}`}>{site.supportEmail}</a>.
          </li>
        </ul>
      </section>

      <InstallBand />
    </>
  )
}
