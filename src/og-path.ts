import type { SiteLanguage } from '#/site-language'
import { isTranslatedPage, sourceLanguage } from '#/site-language'

/**
 * Where a page's preview card is served: / is /og/home.png, /features is /og/features.png.
 * A translated page has a card per language: /nl/features is /og/nl/features.png.
 */
export function ogImagePath(path: string, language: SiteLanguage = sourceLanguage) {
  const name = path === '/' ? 'home' : path.slice(1)
  return language === sourceLanguage || !isTranslatedPage(path)
    ? `/og/${name}.png`
    : `/og/${language}/${name}.png`
}
