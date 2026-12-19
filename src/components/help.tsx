import { Link } from '@tanstack/react-router'
import { useHasSupportChat } from '#/components/SupportChat'
import { SiteLink } from '#/components/site-link'
import { ButtonLink } from '#/components/ui'
import { docsGroups, docsPages } from '#/docs'
import { DOCS_PATH, docPath } from '#/docs-data'
import { m } from '#/paraglide/messages'
import { rich } from '#/rich'
import { site } from '#/site'
import { OPEN_SUPPORT_CHAT } from '#/support-chat'

/** How many pages a group shows before "n more". */
const SHOWN = 4

/** The docs by group, as the sidebar of /docs has them: the help center's articles. */
export function HelpDocs() {
  return (
    <section aria-labelledby="hc-docs" className="hc-section">
      <div className="hc-head">
        <h2 id="hc-docs">{m.help_docs_title()}</h2>
        <SiteLink href={DOCS_PATH}>{m.help_docs_all()}</SiteLink>
      </div>
      <ul className="hc-groups">
        {docsGroups.map((group) => {
          const more = group.pages.length - SHOWN
          return (
            <li className="hc-group" key={group.group}>
              <h3>
                {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a lucide icon the build wrote (vite/docs.ts). */}
                <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: group.icon }} />
                {group.group}
              </h3>
              <ul>
                {group.pages.slice(0, SHOWN).map((slug) => (
                  <li key={slug}>
                    <SiteLink href={docPath(slug)}>
                      {docsPages[slug]?.sidebarTitle ?? docsPages[slug]?.title ?? slug}
                    </SiteLink>
                  </li>
                ))}
              </ul>
              {more > 0 ? (
                <SiteLink className="hc-more" href={docPath(group.pages[SHOWN] ?? 'index')}>
                  {m.help_docs_more({ count: more })}
                </SiteLink>
              ) : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The ways to reach a person: the chat where this page has one, the form and the tickets. */
export function HelpTalk() {
  const hasChat = useHasSupportChat()
  return (
    <section aria-labelledby="hc-talk" className="hc-section">
      <div className="hc-head">
        <h2 id="hc-talk">{m.help_talk_title()}</h2>
      </div>
      <ul className="hc-ways">
        {hasChat ? (
          <li className="hc-way">
            <h3>{m.help_chat_title()}</h3>
            <p>{m.help_chat_body()}</p>
            <button
              className="btn"
              data-tone="primary"
              onClick={() => window.dispatchEvent(new Event(OPEN_SUPPORT_CHAT))}
              type="button"
            >
              {m.help_chat_action()}
            </button>
          </li>
        ) : null}
        <li className="hc-way">
          <h3>{m.help_contact_title()}</h3>
          <p>{m.help_contact_body()}</p>
          {/* One primary action on the page: the chat, or the form where there is no chat.
              A Link, not ButtonLink, whose props lose the route's search type. */}
          <Link
            className="btn"
            data-tone={hasChat ? 'secondary' : 'primary'}
            search={{ topic: 'help' }}
            to="/contact"
          >
            {m.help_contact_action()}
          </Link>
        </li>
        <li className="hc-way">
          <h3>{m.help_tickets_title()}</h3>
          <p>{m.help_tickets_body()}</p>
          <ButtonLink to="/help/tickets" tone="secondary">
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
