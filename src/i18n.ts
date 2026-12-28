import { useLocation } from '@tanstack/react-router'
import { createIsomorphicFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { chosenLanguage, LANGUAGE_COOKIE, LANGUAGE_COOKIE_AGE } from '#/language-choice'
import { overwriteGetLocale } from '#/paraglide/runtime'
import type { SiteLanguage } from '#/site-language'
import { languageOfPath, sourceLanguage } from '#/site-language'

/**
 * The language of the page being rendered, read from its URL. On the server that is the
 * request's, which TanStack Start keeps per request, so two requests at once each get
 * their own. A link that changes language reloads the document, so in the browser the
 * address bar is always right.
 */
export const currentLanguage = createIsomorphicFn()
  .server((): SiteLanguage => {
    try {
      return languageOfPath(new URL(getRequest().url).pathname)
    } catch {
      // Outside a request, as in a build step.
      return sourceLanguage
    }
  })
  .client((): SiteLanguage => languageOfPath(location.pathname))

// Paraglide's message functions (#/paraglide/messages) ask getLocale for the language.
overwriteGetLocale(currentLanguage)

/**
 * The page's language, for a component. It renders again when the page changes, as it
 * does after a link from a Dutch page to the English help center.
 */
export function useSiteLanguage(): SiteLanguage {
  useLocation({ select: (location) => location.pathname })
  return currentLanguage()
}

/** The language the visitor picked in the switcher, from its cookie. Null if they never did. */
export const rememberedLanguage = createIsomorphicFn()
  .server((): SiteLanguage | null => {
    try {
      return chosenLanguage(getRequest().headers.get('cookie'))
    } catch {
      return null
    }
  })
  .client((): SiteLanguage | null => chosenLanguage(document.cookie))

/** Remembers a language picked in the switcher, for the Worker and for links. */
export function rememberLanguage(language: SiteLanguage) {
  const secure = location.protocol === 'https:' ? '; secure' : ''
  // biome-ignore lint/suspicious/noDocumentCookie: one plain cookie; Cookie Store is not in Safari.
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=${LANGUAGE_COOKIE_AGE}; samesite=lax${secure}`
}
