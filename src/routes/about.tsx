import { createFileRoute, Link } from '@tanstack/react-router'
import { authors } from '#/blog-data'
import { LocalTime, ShipLog } from '#/components/about'
import { Avatar } from '#/components/blog'
import { InstallBand, PageHeader } from '#/components/ui'
import { useSiteLanguage } from '#/components/use-site-language'
import { localPage } from '#/page-text'
import { m } from '#/paraglide/messages'
import type { Release } from '#/releases'
import { getReleases } from '#/releases'
import { rich } from '#/rich'
import { innerPageHead } from '#/seo'
import { site } from '#/site'
import { intlLocales } from '#/site-language'

export const Route = createFileRoute('/about')({
  loader: () => getReleases(),
  head: () => innerPageHead(localPage('about')),
  component: About,
})

/**
 * The bios here are longer than the blog's. Photos, roles and links come from the blog
 * authors, so both pages show the same people the same way. Role, place and bio are
 * message functions, called at render in the page's language.
 */
const team = [
  {
    author: authors['karlo-aldrete'],
    role: m.about_karlo_role,
    place: m.about_karlo_place,
    timeZone: 'America/Mexico_City',
    email: site.teamEmails['karlo-aldrete'],
    bio: m.about_karlo_bio,
  },
  {
    author: authors['rik-visser'],
    role: m.about_rik_role,
    place: m.about_rik_place,
    timeZone: 'Europe/Amsterdam',
    email: site.teamEmails['rik-visser'],
    bio: m.about_rik_bio,
  },
]

/** The day of the first stable release, or undefined when GitHub could not be reached. */
function firstRelease(releases: Release[], locale: string) {
  const dates = releases
    .filter((release) => !release.prerelease)
    .map((release) => release.publishedAt)
    .filter((date) => date !== null)
    .sort()
  const first = dates.at(0)
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' })
  return first ? day.format(new Date(first)) : undefined
}

function About() {
  const releases = Route.useLoaderData()
  const since = firstRelease(releases, intlLocales[useSiteLanguage()])

  return (
    <>
      <PageHeader
        {...localPage('about')}
        fact={since ? m.about_since({ date: since }) : undefined}
      />

      <section className="wrap section split" data-reveal="" data-section="story">
        <div className="stack">
          <span className="mono-label eyebrow">{m.about_why_eyebrow()}</span>
          <h2 className="h2">{m.about_why_title()}</h2>
        </div>
        <div className="about-prose">
          <p>{m.about_why_met()}</p>
          <p>{m.about_why_messy()}</p>
          <p>{m.about_why_built()}</p>
        </div>
      </section>

      <section className="wrap section split" data-reveal="" data-section="team">
        <div className="stack">
          <span className="mono-label eyebrow">{m.about_team_eyebrow()}</span>
          <h2 className="h2">{m.about_team_title()}</h2>
          <p className="lead">{m.about_team_lead()}</p>
        </div>
        <div className="about-team wide">
          {team.map(({ author, role, place, timeZone, email, bio }) => (
            <article className="about-person" key={author.id}>
              <div className="top">
                <Avatar author={author} size="lg" />
                <div className="who">
                  <h3>{author.name}</h3>
                  <span className="mono-label">
                    {role()} · {place()}
                  </span>
                  <LocalTime timeZone={timeZone} />
                </div>
              </div>
              <p>{bio()}</p>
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

      <section className="wrap section split" data-reveal="" data-section="ship-log">
        <div className="stack">
          <span className="mono-label eyebrow">{m.about_ship_eyebrow()}</span>
          <h2 className="h2">{m.about_ship_title()}</h2>
          <p className="lead">{m.about_ship_lead()}</p>
        </div>
        <div className="wide">
          <ShipLog releases={releases} />
        </div>
      </section>

      <section className="wrap section split about-build" data-reveal="" data-section="build">
        <div className="stack">
          <span className="mono-label eyebrow">{m.about_build_eyebrow()}</span>
          <h2 className="h2">{m.about_build_title()}</h2>
          <p className="lead">{m.about_build_lead({ license: site.license })}</p>
          <div className="links">
            <a href={site.githubUrl}>{m.about_build_source()}</a>
            <a href={site.issuesUrl}>{m.about_build_issues()}</a>
            <a href={site.contributingUrl}>{m.about_build_contributing()}</a>
            <a href={site.licenseUrl}>{m.about_build_license()}</a>
          </div>
        </div>
        <ul className="about-facts">
          <li>
            {rich(m.about_fact_code(), {
              b: (text) => <b>{text}</b>,
              link: (text) => <Link to="/privacy">{text}</Link>,
            })}
          </li>
          <li>
            {rich(m.about_fact_help({ email: site.supportEmail }), {
              b: (text) => <b>{text}</b>,
              link: (text) => (
                <Link search={{ topic: 'help' }} to="/contact">
                  {text}
                </Link>
              ),
              mail: (text) => <a href={`mailto:${site.supportEmail}`}>{text}</a>,
            })}
          </li>
        </ul>
      </section>

      <InstallBand />
    </>
  )
}
