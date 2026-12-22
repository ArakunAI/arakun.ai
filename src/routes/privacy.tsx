import { createFileRoute, Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { reopenConsent, useAnalytics } from '#/analytics'
import { InlineContact } from '#/components/contact'
import { SiteLink } from '#/components/site-link'
import { PageHeader, useGlideToHash } from '#/components/ui'
import { docPath } from '#/docs-data'
import { rememberLanguage, useSiteLanguage } from '#/i18n'
import { localPage } from '#/page-text'
import { m } from '#/paraglide/messages'
import { rich } from '#/rich'
import { innerPageHead } from '#/seo'
import { site } from '#/site'
import { intlLocales, sourceLanguage } from '#/site-language'

export const Route = createFileRoute('/privacy')({
  head: () => innerPageHead(localPage('privacy')),
  component: Privacy,
})

// The data request form in "Your choices"; the link at the top opens it.
const REQUEST_ID = 'data-request'

const domain = new URL(site.url).host

/** The markup the policy's messages use, as `rich()` turns it into elements. */
const tags = {
  b: (text: string) => <strong>{text}</strong>,
  code: (text: string) => <code>{text}</code>,
  mail: (text: string) => <a href={`mailto:${site.privacyEmail}`}>{text}</a>,
  request: (text: string) => <a href={`#${REQUEST_ID}`}>{text}</a>,
  docs: (text: string) => <SiteLink href={docPath('crash-reports')}>{text}</SiteLink>,
  pro: (text: string) => <Link to="/pro">{text}</Link>,
  contact: (text: string) => <Link to="/contact">{text}</Link>,
  cookies: (text: string) => <ConsentLink label={text} />,
  // As the language switcher does, so the Worker doesn't send the visitor back here.
  english: (text: string) => (
    <a href="/privacy" hrefLang="en" onClick={() => rememberLanguage(sourceLanguage)}>
      {text}
    </a>
  ),
}

const t = (text: string) => rich(text, tags)

// Each section's anchor and title, in page order: the list beside the policy reads it too.
const sections = {
  who: m.privacy_who_title,
  'without-consent': m.privacy_without_title,
  analytics: m.privacy_analytics_title,
  'server-errors': m.privacy_server_title,
  downloads: m.privacy_downloads_title,
  app: m.privacy_app_title,
  feedback: m.privacy_feedback_title,
  waitlist: m.privacy_waitlist_title,
  beta: m.privacy_beta_title,
  'contact-form': m.privacy_contact_title,
  chat: m.privacy_chat_title,
  x: m.privacy_x_title,
  basis: m.privacy_basis_title,
  where: m.privacy_where_title,
  'how-long': m.privacy_keep_title,
  choices: m.privacy_choices_title,
}

function Section({ id, children }: { id: keyof typeof sections; children: ReactNode }) {
  return (
    <section id={id}>
      <h2>{sections[id]()}</h2>
      {children}
    </section>
  )
}

function Privacy() {
  const page = localPage('privacy')
  // The day the policy last changed in substance: pages.privacy.updated, shown at the top and bottom.
  const language = useSiteLanguage()
  const date = new Intl.DateTimeFormat(intlLocales[language], {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(page.updated))
  const privacyEmail = { email: site.privacyEmail }
  const glideToHash = useGlideToHash()

  return (
    <>
      <PageHeader
        fact={m.privacy_updated({ date })}
        label={page.label}
        lead={page.lead}
        title={page.title}
      />
      <div className="wrap ref">
        <nav aria-label={m.features_toc()} className="ftoc privacy-toc">
          <span className="mono-label">{m.features_toc()}</span>
          {Object.entries(sections).map(([id, title]) => (
            <a href={`#${id}`} key={id} onClick={glideToHash}>
              {title()}
            </a>
          ))}
        </nav>
        <article className="privacy">
          {/* The policy is legal text: the English is the one we stand by. */}
          {language !== sourceLanguage && (
            <aside className="callout">
              <p>{t(m.privacy_translation())}</p>
            </aside>
          )}
          <Section id="who">
            <p>
              {t(
                m.privacy_who_body({
                  domain,
                  operator: site.operator.name,
                  address: site.operator.address,
                  ...privacyEmail,
                })
              )}
            </p>
          </Section>

          <Section id="without-consent">
            <p>{m.privacy_without_intro()}</p>
            <ul>
              <li>{m.privacy_without_banner()}</li>
              <li>{m.privacy_without_theme()}</li>
            </ul>
            <p>{t(m.privacy_without_language())}</p>
            <p>{m.privacy_without_cloudflare()}</p>
          </Section>

          <Section id="analytics">
            <p>{m.privacy_analytics_intro()}</p>
            <ul>
              <li>{m.privacy_analytics_pages()}</li>
              <li>{m.privacy_analytics_clicks()}</li>
              <li>{m.privacy_analytics_scroll()}</li>
              <li>{m.privacy_analytics_browser()}</li>
              <li>{m.privacy_analytics_speed()}</li>
              <li>{m.privacy_analytics_errors()}</li>
            </ul>
            <p>{m.privacy_analytics_cookie()}</p>
            <p>{m.privacy_analytics_use()}</p>
          </Section>

          <Section id="server-errors">
            <p>{m.privacy_server_body()}</p>
          </Section>

          <Section id="downloads">
            <p>{m.privacy_downloads_body()}</p>
          </Section>

          <Section id="app">
            <p>{m.privacy_app_intro()}</p>
            <p>{m.privacy_app_choose()}</p>
            <ul>
              <li>{t(m.privacy_app_crashes())}</li>
              <li>{t(m.privacy_app_usage())}</li>
            </ul>
            <p>{m.privacy_app_carries()}</p>
            <p>{t(m.privacy_app_id())}</p>
          </Section>

          <Section id="feedback">
            <p>{m.privacy_feedback_intro()}</p>
            <ul>
              <li>{t(m.privacy_feedback_forms())}</li>
              <li>{t(m.privacy_feedback_email())}</li>
              <li>{t(m.privacy_feedback_surveys())}</li>
              <li>{t(m.privacy_feedback_agents())}</li>
            </ul>
            <p>{t(m.privacy_feedback_carries())}</p>
            <p>{m.privacy_feedback_github()}</p>
            <p>{m.privacy_feedback_ai()}</p>
            <p>{m.privacy_feedback_linear()}</p>
          </Section>

          <Section id="waitlist">
            <p>{t(m.privacy_waitlist_body())}</p>
          </Section>

          <Section id="beta">
            <p>{m.privacy_beta_body()}</p>
          </Section>

          <Section id="contact-form">
            <p>{t(m.privacy_contact_intro())}</p>
            <ul>
              <li>{t(m.privacy_contact_help())}</li>
              <li>{t(m.privacy_contact_bugs())}</li>
              <li>{t(m.privacy_contact_docs())}</li>
              <li>{t(m.privacy_contact_data(privacyEmail))}</li>
              <li>{t(m.privacy_contact_sales({ email: site.salesEmail }))}</li>
            </ul>
            <p>{m.privacy_contact_filter()}</p>
          </Section>

          <Section id="chat">
            <p>{m.privacy_chat_assistant()}</p>
            <p>{m.privacy_chat_sends()}</p>
            <p>{t(m.privacy_chat_keeps())}</p>
          </Section>

          <Section id="x">
            <p>{m.privacy_x_body()}</p>
          </Section>

          <Section id="basis">
            <p>{m.privacy_basis_body()}</p>
          </Section>

          <Section id="where">
            <p>{m.privacy_where_posthog()}</p>
            <p>{m.privacy_where_github()}</p>
            <p>{m.privacy_where_linear()}</p>
            <p>{m.privacy_where_cloudflare()}</p>
            <p>{m.privacy_where_discord()}</p>
          </Section>

          <Section id="how-long">
            <p>{m.privacy_keep_body()}</p>
          </Section>

          <Section id="choices">
            <ul>
              <li>{t(m.privacy_choices_consent())}</li>
              <li>{m.privacy_choices_app()}</li>
              <li>{t(m.privacy_choices_env())}</li>
              <li>{t(m.privacy_choices_id())}</li>
              <li>{t(m.privacy_choices_request(privacyEmail))}</li>
              <li>{m.privacy_choices_complain()}</li>
            </ul>
            <InlineContact
              actions={[{ label: m.privacy_request_action(), topic: 'privacy' }]}
              id={REQUEST_ID}
              lead={m.privacy_request_lead()}
              title={m.privacy_request_title()}
            />
          </Section>

          <p className="updated">{m.privacy_last_updated({ date })}</p>
        </article>
      </div>
    </>
  )
}

// A button where PostHog is on, so the sentence works as the control it describes.
function ConsentLink({ label }: { label: string }) {
  const { available } = useAnalytics()
  if (!available) {
    return <>"{label}"</>
  }
  return (
    <button className="inline" onClick={reopenConsent} type="button">
      {label}
    </button>
  )
}
