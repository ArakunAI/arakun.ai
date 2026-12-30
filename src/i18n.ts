import { chosenLanguage, LANGUAGE_COOKIE, LANGUAGE_COOKIE_AGE } from '#/language-choice'
import { inBrowser, pageScope } from '#/page-scope'
import { overwriteGetLocale } from '#/paraglide/runtime'
import type { SiteLanguage } from '#/site-language'
import { languageOfPath, sourceLanguage } from '#/site-language'

/**
 * The language of the page being rendered, read from its URL. On the server that is the
 * request's. A link that changes language reloads the document, so in the browser the
 * address bar is always right. Outside a request, as in a build step, it is English.
 */
export const currentLanguage = (): SiteLanguage =>
  inBrowser ? languageOfPath(location.pathname) : (pageScope()?.language ?? sourceLanguage)

// Paraglide's message functions (#/paraglide/messages) ask getLocale for the language.
overwriteGetLocale(currentLanguage)

/** The language the visitor picked in the switcher, from its cookie. Null if they never did. */
export const rememberedLanguage = (): SiteLanguage | null =>
  inBrowser ? chosenLanguage(document.cookie) : (pageScope()?.remembered ?? null)

/** Remembers a language picked in the switcher, for the Worker and for links. */
export function rememberLanguage(language: SiteLanguage) {
  const secure = location.protocol === 'https:' ? '; secure' : ''
  // biome-ignore lint/suspicious/noDocumentCookie: one plain cookie; Cookie Store is not in Safari.
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=${LANGUAGE_COOKIE_AGE}; samesite=lax${secure}`
}
