import { sequence } from 'astro:middleware'
import { AsyncLocalStorage } from 'node:async_hooks'
import { captureServerException } from '@rivi-software/posthog-tanstack-start/server'
import type { MiddlewareHandler } from 'astro'
import { DOCS_PATH } from '#/docs-path'
import { chosenLanguage, languageRedirect } from '#/language-choice'
import { hasMarkdownPage, pageMarkdown, prefersMarkdown } from '#/markdown'
import { movedToDocs } from '#/old-paths'
import type { PageScope } from '#/page-scope'
import { readPageScopeFrom } from '#/page-scope'
import { site } from '#/site'
import { parsePath, sourceLanguage } from '#/site-language'

const DOCS_HOST = 'docs.arakun.dev'
/** The site moved from arakun.dev to arakun.ai; old links and install commands still land. */
const OLD_HOSTS = new Set(['arakun.dev', 'www.arakun.dev', 'www.arakun.ai'])
const MD_SUFFIX = /\.md$/u

const isRead = (request: Request) => request.method === 'GET' || request.method === 'HEAD'

function hasVaryToken(header: string | null, token: string): boolean {
  if (!header) {
    return false
  }
  const target = token.toLowerCase()
  return header.split(',').some((value) => value.trim().toLowerCase() === target)
}

/** One address for every page, so links, caches and search engines don't split in two. */
const oldHostRedirect: MiddlewareHandler = ({ request, url }, next) => {
  if (!OLD_HOSTS.has(url.hostname)) {
    return next()
  }
  // 308 keeps the method and body, for a form posted from a tab opened before the move.
  // GET stays 301: Windows PowerShell 5.1's `irm` doesn't follow a 308.
  return new Response(null, {
    status: isRead(request) ? 301 : 308,
    headers: { location: `${site.url}${url.pathname}${url.search}` },
  })
}

/**
 * The docs used to live on docs.arakun.dev, which now points at this Worker. Every old
 * link lands on the same page of the docs at arakun.ai/docs: /install on /docs/install.
 */
const docsHostRedirect: MiddlewareHandler = ({ url }, next) => {
  if (url.hostname !== DOCS_HOST) {
    return next()
  }
  const path = url.pathname === '/' ? '' : url.pathname
  return new Response(null, {
    status: 301,
    headers: { location: `${site.url}${DOCS_PATH}${path}${url.search}` },
  })
}

/** A page that moved to the docs. Its old address answers for good: other sites link to it. */
const movedPageRedirect: MiddlewareHandler = ({ url }, next) => {
  const path = movedToDocs(url.pathname)
  if (path === undefined) {
    return next()
  }
  return new Response(null, {
    status: 301,
    headers: { location: `${site.url}${path}${url.search}` },
  })
}

/**
 * Astro answers a page as `text/html`. The site has always named the encoding in the
 * header too, which a crawler reads before the page's `<meta charset>`.
 */
const htmlCharset: MiddlewareHandler = async (_context, next) => {
  const response = await next()
  if (response.headers.get('content-type') === 'text/html') {
    response.headers.set('content-type', 'text/html; charset=utf-8')
  }
  return response
}

/** A page or endpoint that throws answers 500; PostHog hears of it. No cookie is set here. */
const reportErrors: MiddlewareHandler = async ({ request }, next) => {
  try {
    return await next()
  } catch (error) {
    captureServerException(error, { request })
    throw error
  }
}

/**
 * An English page that is also translated opens in the visitor's language: the one they
 * picked in the switcher, or else their country's (src/language-choice.ts).
 */
const visitorLanguage: MiddlewareHandler = ({ request, url }, next) => {
  const { headers } = request
  // Cloudflare puts the visitor's country on the request. Local dev has none.
  const { cf } = request as { cf?: { country?: string } }
  const location = languageRedirect({
    method: request.method,
    path: url.pathname,
    search: url.search,
    accept: headers.get('accept'),
    userAgent: headers.get('user-agent'),
    cookie: headers.get('cookie'),
    country: cf?.country ?? null,
    acceptLanguage: headers.get('accept-language'),
  })
  if (location === null) {
    return next()
  }
  return new Response(null, {
    status: 302,
    // The answer depends on who asks, so no cache may keep it.
    headers: { location, 'cache-control': 'private, no-store', vary: 'Cookie' },
  })
}

// An agent that sends `Accept: text/markdown` gets the page as Markdown.
// `<page>.md` asks for the same Markdown by URL, for tools that can't set a header.
const markdownForAgents: MiddlewareHandler = async ({ request, url }, next) => {
  const read = isRead(request)
  const asFile = read && MD_SUFFIX.test(url.pathname)
  const page = asFile ? url.pathname.replace(MD_SUFFIX, '') : url.pathname
  const isPage = read && hasMarkdownPage(page)
  if (isPage && (asFile || prefersMarkdown(request.headers.get('accept')))) {
    const body = pageMarkdown(page)
    if (body !== null) {
      return new Response(request.method === 'HEAD' ? null : body, {
        headers: {
          'cache-control': 'public, max-age=3600',
          'content-type': 'text/markdown; charset=utf-8',
          vary: 'Accept',
        },
      })
    }
  }
  const response = await next()
  if (isPage && !hasVaryToken(response.headers.get('vary'), 'accept')) {
    response.headers.append('vary', 'Accept')
  }
  return response
}

// The Worker renders several requests at once. Each keeps its own scope here, where the
// message functions and the components find it (src/page-scope.ts).
const scopes = new AsyncLocalStorage<PageScope>()
readPageScopeFrom(() => scopes.getStore())

/**
 * /nl/features is the features page in Dutch: each page exists once, at its English path
 * (src/site-language.ts). /nl/help is left as it is, so it is a 404.
 */
const pageLanguage: MiddlewareHandler = ({ request, url }, next) => {
  // A page that rewrites to another, as an unknown invite does to the 404 page, comes
  // through here again. The page the visitor asked for decides the language.
  if (scopes.getStore()) {
    return next()
  }
  const page = parsePath(url.pathname)
  const scope: PageScope = {
    language: page?.language ?? sourceLanguage,
    remembered: chosenLanguage(request.headers.get('cookie')),
    path: page?.path ?? url.pathname,
    search: url.search,
    latest: null,
  }
  const rewritten = page && page.path !== url.pathname ? `${page.path}${url.search}` : undefined
  return scopes.run(scope, () => (rewritten ? next(rewritten) : next()))
}

export const onRequest = sequence(
  oldHostRedirect,
  docsHostRedirect,
  movedPageRedirect,
  htmlCharset,
  reportErrors,
  visitorLanguage,
  markdownForAgents,
  pageLanguage
)
