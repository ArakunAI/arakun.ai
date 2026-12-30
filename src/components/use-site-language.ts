import { useLocation } from '@tanstack/react-router'
import { currentLanguage } from '#/i18n'
import type { SiteLanguage } from '#/site-language'

/**
 * The page's language, for a component. It renders again when the page changes, as it
 * does after a link from a Dutch page to the English help center.
 */
export function useSiteLanguage(): SiteLanguage {
  useLocation({ select: (location) => location.pathname })
  return currentLanguage()
}
