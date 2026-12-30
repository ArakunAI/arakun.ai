import { Link } from '@tanstack/react-router'
import { SiteLink } from '#/components/site-link'
import { ButtonLink } from '#/components/ui'
import { DOCS_PATH, docPath } from '#/docs-path'
import { helpDocs } from '#/help-docs'
import { m } from '#/paraglide/messages'
import { rich } from '#/rich'
import { site } from '#/site'

/** The main docs pages by topic: the help center's articles. */
export function HelpDocs() {
  return (
    <section aria-labelledby="hc-docs" className="hc-section">
      <div className="hc-head">
        <h2 id="hc-docs">{m.help_docs_title()}</h2>
        <SiteLink href={DOCS_PATH}>{m.help_docs_all()}</SiteLink>
      </div>
      <ul className="hc-groups">
        {helpDocs.map((topic) => (
          <li className="hc-group" key={topic.group}>
            <h3>
              {/* biome-ignore lint/security/noDangerouslySetInnerHtml: lucide's own SVG markup, fixed at build time. */}
              <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: topic.icon }} />
              {topic.group}
            </h3>
            <ul>
              {topic.pages.map((page) => (
                <li key={page.slug}>
                  <SiteLink href={docPath(page.slug)}>{page.title}</SiteLink>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The ways to reach a person: the form and the tickets. */
export function HelpTalk() {
  return (
    <section aria-labelledby="hc-talk" className="hc-section">
      <div className="hc-head">
        <h2 id="hc-talk">{m.help_talk_title()}</h2>
      </div>
      <ul className="hc-ways">
        <li className="hc-way">
          <h3>{m.help_contact_title()}</h3>
          <p>{m.help_contact_body()}</p>
          {/* A Link, not ButtonLink, whose props lose the route's search type. */}
          <Link className="btn" data-tone="primary" search={{ topic: 'help' }} to="/contact">
            {m.help_contact_action()}
          </Link>
        </li>
        <li className="hc-way">
          <h3>{m.help_tickets_title()}</h3>
          <p>{m.help_tickets_body()}</p>
          <ButtonLink href="/help/tickets" tone="secondary">
            {m.help_tickets_action()}
          </ButtonLink>
        </li>
      </ul>
      <p className="hc-mail">
        {rich(m.help_email({ email: site.supportEmail }), {
          mail: (text) => <a href={`mailto:${site.supportEmail}`}>{text}</a>,
        })}
      </p>
    </section>
  )
}
