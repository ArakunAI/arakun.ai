import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { agents, pages, site } from '#/site'
import type { SiteLanguage } from '#/site-language'
import { intlLocales } from '#/site-language'

/**
 * The text of the translated pages' heads, in the page's language. site.ts keeps the
 * English for the files machines read (llms.txt, the Markdown copies); a change to the
 * English here goes in messages/en.json and there.
 */

/** "a, b and c" in a language. English without the serial comma, as the site writes it. */
export function listIn(items: readonly string[], language: SiteLanguage = getLocale()) {
  const locale = language === 'en' ? 'en-GB' : intlLocales[language]
  return new Intl.ListFormat(locale, { type: 'conjunction' }).format(items)
}

/** The home page's description, and the app's in its structured data. */
export const siteDescription = () =>
  m.site_description({ agents: listIn(agents.map((agent) => agent.name)) })

const license = { license: site.license }
const domain = { domain: new URL(site.url).host }

/**
 * The inner pages with their header and head in the page's language. The changelog is
 * English only, so it keeps site.ts's text.
 */
export function localPages() {
  return {
    ...pages,
    features: {
      ...pages.features,
      label: m.page_features_label(),
      tab: m.page_features_tab(),
      title: m.page_features_title(),
      lead: m.page_features_lead(),
    },
    download: {
      ...pages.download,
      label: m.page_download_label(),
      tab: m.page_download_tab(),
      // Not "Install Arakun": that is the title of the install page in the docs.
      title: m.page_download_title(),
      lead: m.page_download_lead(license),
    },
    about: {
      ...pages.about,
      label: m.page_about_label(),
      tab: m.page_about_tab(),
      title: m.page_about_title(),
      lead: m.page_about_lead(),
    },
    blog: {
      ...pages.blog,
      label: m.page_blog_label(),
      tab: m.page_blog_tab(),
      title: m.page_blog_title(),
      lead: m.page_blog_lead(),
      description: m.page_blog_description(),
    },
    pro: {
      ...pages.pro,
      label: m.page_pro_label(),
      tab: m.page_pro_tab(),
      title: m.page_pro_title(),
      lead: m.page_pro_lead(),
      description: m.page_pro_description(),
    },
    help: {
      ...pages.help,
      label: m.page_help_label(),
      tab: m.page_help_tab(),
      title: m.page_help_title(),
      lead: m.page_help_lead(),
      description: m.page_help_description(),
    },
    contact: {
      ...pages.contact,
      label: m.page_contact_label(),
      tab: m.page_contact_tab(),
      title: m.page_contact_title(),
      lead: m.page_contact_lead(),
      description: m.page_contact_description(),
    },
    privacy: {
      ...pages.privacy,
      label: m.page_privacy_label(),
      tab: m.page_privacy_tab(domain),
      title: m.page_privacy_title(),
      lead: m.page_privacy_lead(domain),
      description: m.page_privacy_description(domain),
    },
  }
}

type LocalPages = ReturnType<typeof localPages>

/** A page's path, sitemap date, header and head text. */
export type PageText = LocalPages[keyof LocalPages]

/** One page of localPages, for a route's head and header. */
export const localPage = <K extends keyof LocalPages>(key: K): LocalPages[K] => localPages()[key]
