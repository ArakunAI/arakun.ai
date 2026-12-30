import { chosenLanguage, LANGUAGE_COOKIE, LANGUAGE_COOKIE_AGE } from '#/language-choice'
import { overwriteGetLocale } from '#/paraglide/runtime'
import type { SiteLanguage } from '#/site-language'
import { languageOfPath, sourceLanguage } from '#/site-language'

/** What the server knows about the request it is rendering. */
export interface RequestLanguage {
  /** The language of the page, from the URL the visitor asked for. */
  language: SiteLanguage
  /** The language the visitor picked in the switcher. Null if they never did. */
  remembered: SiteLanguage | null
}

// The Worker renders several requests at once, so the language can't be one variable.
// src/middleware.ts keeps it per request and hands its reader over here. This module is
// also loaded in the browser, where Node's AsyncLocalStorage doesn't exist.
let requestLanguage: (() => RequestLanguage | undefined) | undefined

/** Tells this module where the server keeps the language of the request it renders. */
export function readRequestLanguageFrom(read: () => RequestLanguage | undefined) {
  requestLanguage = read
}

const inBrowser = typeof document !== 'undefined'

/**
 * The language of the page being rendered, read from its URL. On the server that is the
 * request's. A link that changes language reloads the document, so in the browser the
 * address bar is always right. Outside a request, as in a build step, it is English.
 */
export const currentLanguage = (): SiteLanguage =>
  inBrowser ? languageOfPath(location.pathname) : (requestLanguage?.()?.language ?? sourceLanguage)

// Paraglide's message functions (#/paraglide/messages) ask getLocale for the language.
overwriteGetLocale(currentLanguage)

/** The language the visitor picked in the switcher, from its cookie. Null if they never did. */
export const rememberedLanguage = (): SiteLanguage | null =>
  inBrowser ? chosenLanguage(document.cookie) : (requestLanguage?.()?.remembered ?? null)

/** Remembers a language picked in the switcher, for the Worker and for links. */
export function rememberLanguage(language: SiteLanguage) {
  const secure = location.protocol === 'https:' ? '; secure' : ''
  // biome-ignore lint/suspicious/noDocumentCookie: one plain cookie; Cookie Store is not in Safari.
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=${LANGUAGE_COOKIE_AGE}; samesite=lax${secure}`
}
