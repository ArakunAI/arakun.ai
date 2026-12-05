/**
 * Which language a visitor gets when they open an English page that is also translated.
 * The language they picked in the switcher wins, then the one their country speaks, then
 * English. Only English URLs are sent on: a link to /nl/features opens that page, and
 * search engines can crawl every language. See agents/adr/0003-pick-the-language-by-country.md.
 */
import type { SiteLanguage } from './site-language.ts'
import {
  isTranslatedPage,
  liveLanguages,
  localizePath,
  parsePath,
  sourceLanguage,
} from './site-language.ts'

/** The cookie the switcher sets. The Worker reads it, so it can't live in local storage. */
export const LANGUAGE_COOKIE = 'lang'

/** A year, in seconds. */
export const LANGUAGE_COOKIE_AGE = 31_536_000

const isLive = (value: string): value is SiteLanguage =>
  (liveLanguages as readonly string[]).includes(value)

/** The live language in the switcher's cookie, or null when there is none. */
export function chosenLanguage(cookieHeader: string | null): SiteLanguage | null {
  for (const part of cookieHeader?.split(';') ?? []) {
    const [name, value = ''] = part.trim().split('=')
    if (name === LANGUAGE_COOKIE && isLive(value)) {
      return value
    }
  }
  return null
}

// Countries where most people read the language. Belgium is split, so the browser decides.
const COUNTRY_LANGUAGES: Record<string, SiteLanguage> = {
  NL: 'nl',
  SR: 'nl',
  AW: 'nl',
  CW: 'nl',
  SX: 'nl',
  BQ: 'nl',
  ...Object.fromEntries(
    [
      'ES',
      'MX',
      'AR',
      'CO',
      'CL',
      'PE',
      'VE',
      'EC',
      'GT',
      'CU',
      'BO',
      'DO',
      'HN',
      'PY',
      'SV',
      'NI',
      'CR',
      'PA',
      'UY',
      'PR',
      'GQ',
    ].map((country) => [country, 'es'])
  ),
}

const ASKS_FOR_DUTCH = /(?:^|,)\s*nl\b/iu

/** The live language of a country (ISO 3166 code), or null for English. */
export function countryLanguage(
  country: string | null,
  acceptLanguage: string | null
): SiteLanguage | null {
  if (country === 'BE') {
    return ASKS_FOR_DUTCH.test(acceptLanguage ?? '') && isLive('nl') ? 'nl' : null
  }
  const language = country ? COUNTRY_LANGUAGES[country.toUpperCase()] : undefined
  return language && isLive(language) ? language : null
}

const CRAWLER = /bot|crawl|spider|slurp|preview|facebookexternalhit/iu

export interface Visit {
  accept: string | null
  acceptLanguage: string | null
  cookie: string | null
  country: string | null
  method: string
  path: string
  search: string
  userAgent: string | null
}

/** Where to send a visit instead, or null to serve the page it asked for. */
export function languageRedirect(visit: Visit): string | null {
  const opensPage =
    (visit.method === 'GET' || visit.method === 'HEAD') &&
    (visit.accept ?? '').includes('text/html') &&
    !CRAWLER.test(visit.userAgent ?? '')
  if (!(opensPage && isTranslatedPage(visit.path))) {
    return null
  }
  if (parsePath(visit.path)?.language !== sourceLanguage) {
    return null
  }
  const language =
    chosenLanguage(visit.cookie) ?? countryLanguage(visit.country, visit.acceptLanguage)
  if (!language || language === sourceLanguage) {
    return null
  }
  return localizePath(visit.path, language) + visit.search
}
