import { posthogRequestErrors } from '@rivi-software/posthog-tanstack-start/start'
import { isNotFound, isRedirect } from '@tanstack/react-router'
import { createMiddleware, createStart } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { DOCS_PATH } from '#/docs-path'
import { InputError } from '#/input-error'
import { languageRedirect } from '#/language-choice'
import { hasMarkdownPage, pageMarkdown, prefersMarkdown } from '#/markdown'
import { movedToDocs } from '#/old-paths'
import { site } from '#/site'

const DOCS_HOST = 'docs.arakun.dev'
/** The site moved from arakun.dev to arakun.ai; old links and install commands still land. */
const OLD_HOSTS = new Set(['arakun.dev', 'www.arakun.dev', 'www.arakun.ai'])
const MD_SUFFIX = /\.md$/u

function hasVaryToken(header: string | null, token: string): boolean {
  if (!header) {
    return false
  }
  const target = token.toLowerCase()
  return header.split(',').some((value) => value.trim().toLowerCase() === target)
}

// Serve Markdown directly when an agent sends `Accept: text/markdown` so TanStack
// Start does not reject it with HTTP 406.
// `<page>.md` asks for the same Markdown by URL, for tools that can't set a header.
const markdownForAgents = createMiddleware().server(async ({ next, pathname, request }) => {
  const read = request.method === 'GET' || request.method === 'HEAD'
  const asFile = read && MD_SUFFIX.test(pathname)
  const page = asFile ? pathname.replace(MD_SUFFIX, '') : pathname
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
  const result = await next()
  if (isPage && !hasVaryToken(result.response.headers.get('vary'), 'accept')) {
    result.response.headers.append('vary', 'Accept')
  }
  return result
})

/**
 * The docs used to live on docs.arakun.dev, which now points at this Worker. Every old
 * link lands on the same page of the docs at arakun.ai/docs: /install on /docs/install.
 */
const docsHostRedirect = createMiddleware().server(({ next, request }) => {
  const url = new URL(request.url)
  if (url.hostname !== DOCS_HOST) {
    return next()
  }
  const path = url.pathname === '/' ? '' : url.pathname
  return new Response(null, {
    status: 301,
    headers: { location: `${site.url}${DOCS_PATH}${path}${url.search}` },
  })
})

/** A page that moved to the docs. Its old address answers for good: other sites link to it. */
const movedPageRedirect = createMiddleware().server(({ next, pathname, request }) => {
  const path = movedToDocs(pathname)
  if (path === undefined) {
    return next()
  }
  return new Response(null, {
    status: 301,
    headers: { location: `${site.url}${path}${new URL(request.url).search}` },
  })
})

/** One address for every page, so links, caches and search engines don't split in two. */
const oldHostRedirect = createMiddleware().server(({ next, request }) => {
  const url = new URL(request.url)
  if (!OLD_HOSTS.has(url.hostname)) {
    return next()
  }
  // 308 keeps the method and body, for a form posted from a tab opened before the move.
  // GET stays 301: Windows PowerShell 5.1's `irm` doesn't follow a 308.
  const read = request.method === 'GET' || request.method === 'HEAD'
  return new Response(null, {
    status: read ? 301 : 308,
    headers: { location: `${site.url}${url.pathname}${url.search}` },
  })
})

/**
 * An English page that is also translated opens in the visitor's language: the one they
 * picked in the switcher, or else their country's (src/language-choice.ts).
 */
const visitorLanguage = createMiddleware().server(({ next, pathname, request }) => {
  const url = new URL(request.url)
  const { headers } = request
  // Cloudflare puts the visitor's country on the request. Local dev has none.
  const { cf } = request as { cf?: { country?: string } }
  const location = languageRedirect({
    method: request.method,
    path: pathname,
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
})

/**
 * Like the library's posthogFunctionErrors, but a form answer the server turns down
 * (InputError) is the visitor's typo, not a fault, so it doesn't reach PostHog.
 */
const functionErrors = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  try {
    return await next()
  } catch (error) {
    if (!(error instanceof InputError || isRedirect(error) || isNotFound(error))) {
      const { captureServerException } = await import(
        '@rivi-software/posthog-tanstack-start/server'
      )
      captureServerException(error, { request: getRequest() })
    }
    throw error
  }
})

// Server functions and server routes turn a thrown error into a response before the
// Worker sees it, so these report it to PostHog. No cookie is set on the server.
export const startInstance = createStart(() => ({
  requestMiddleware: [
    oldHostRedirect,
    docsHostRedirect,
    movedPageRedirect,
    posthogRequestErrors,
    visitorLanguage,
    markdownForAgents,
  ],
  functionMiddleware: [functionErrors],
}))
