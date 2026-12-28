import { docPath } from './docs-path.ts'

const CHANGELOG = /^\/changelog(?:\/|(?<md>\.md))?$/u

/**
 * Where an address that moved to the docs is now, or undefined for any other path. The app's
 * releases, posts and search results link to /changelog. The browser keeps the #v0.51.0 of
 * a link to one release.
 */
export function movedToDocs(pathname: string): string | undefined {
  const match = CHANGELOG.exec(pathname)
  return match ? `${docPath('changelog')}${match.groups?.md ?? ''}` : undefined
}
