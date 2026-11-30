/**
 * Screenshots the docs share with the site: docs/images/<name>.webp is the same file
 * as public/img/<name>.webp, which also comes 720 and 1440 pixels wide. The docs
 * point at those copies so a phone doesn't load the full capture.
 */
export const sharedCaptures = ['app', 'customize', 'diff', 'palette'].flatMap((name) => [
  `${name}-dark`,
  `${name}-light`,
])

const DOCS_IMAGE = /^\/docs\/images\/(?<name>[a-z-]+)\.webp$/u

/** The srcset for a docs image the site has smaller copies of, else undefined. */
export function docsImageSrcSet(src: string) {
  const name = DOCS_IMAGE.exec(src)?.groups?.name
  if (!(name && sharedCaptures.includes(name))) {
    return
  }
  return `/img/${name}-720.webp 719w, /img/${name}-1440.webp 1438w, ${src} 2876w`
}
