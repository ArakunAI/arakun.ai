import type { Latest } from '#/releases'
import type { SiteLanguage } from '#/site-language'

/** What the server knows about the page it is rendering for one request. */
export interface PageScope {
  /** The language of the page, from the URL the visitor asked for. */
  language: SiteLanguage
  /** The release the page offers. The layout sets it before the page renders. */
  latest: Latest | null
  /** The page's English path: /features for /nl/features. */
  path: string
  /** The language the visitor picked in the switcher. Null if they never did. */
  remembered: SiteLanguage | null
  /** The query string, with its `?`, or empty. */
  search: string
}

// The Worker renders several requests at once, so none of this can be one variable.
// src/middleware.ts keeps a scope per request and hands its reader over here. This module
// also loads in the browser, where Node's AsyncLocalStorage doesn't exist.
let read: (() => PageScope | undefined) | undefined

/** Tells this module where the server keeps the scope of the request it renders. */
export function readPageScopeFrom(reader: () => PageScope | undefined) {
  read = reader
}

/** The scope of the request being rendered. Undefined in the browser and in a build step. */
export const pageScope = (): PageScope | undefined => read?.()

export const inBrowser = typeof document !== 'undefined'
