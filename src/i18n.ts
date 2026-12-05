import { useLocation } from '@tanstack/react-router'
import { createIsomorphicFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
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
 * does after a link from a Dutch page to the English changelog.
 */
export function useSiteLanguage(): SiteLanguage {
  useLocation({ select: (location) => location.pathname })
  return currentLanguage()
}
