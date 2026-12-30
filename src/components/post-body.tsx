import { bodies } from 'virtual:blog/bodies'
import type { MDXContent } from 'mdx/types'
import type { LazyExoticComponent } from 'react'
import { lazy, Suspense, useRef } from 'react'
import { loadFigures, mdxComponents } from './blog-mdx'
import { usePostRead } from './use-analytics'

// Published posts and their translations only, one chunk each (vite/blog.ts), so neither
// a draft nor another post's text ships with this page. Keyed by bodyKey (src/blog.ts).
const loaded = new Map<string, MDXContent>()
const lazyBodies = new Map<string, LazyExoticComponent<MDXContent>>()

/**
 * Loads a post's body before the page renders, so the server writes it at once. False
 * when there is no such body. The browser hasn't run this when it hydrates; there the
 * body loads lazily while React keeps the server's markup on screen.
 */
export async function loadBody(key: string, figures: boolean): Promise<boolean> {
  const load = bodies[key]
  if (!load) {
    return false
  }
  const [body] = await Promise.all([load(), figures ? loadFigures() : null])
  loaded.set(key, body.default)
  return true
}

function bodyOf(key: string): MDXContent | LazyExoticComponent<MDXContent> {
  const ready = loaded.get(key)
  if (ready) {
    return ready
  }
  let body = lazyBodies.get(key)
  if (!body) {
    body = lazy(bodies[key] as () => Promise<{ default: MDXContent }>)
    lazyBodies.set(key, body)
  }
  return body
}

/**
 * A post's article, the island of a post's page: its figures play, zoom and switch tabs,
 * so React hydrates it. `lang` is set when the post shows in another language than the page.
 */
export function PostBody({
  bodyKey,
  lang,
  slug,
}: {
  bodyKey: string
  lang?: string
  slug: string
}) {
  const Body = bodyOf(bodyKey)
  const end = useRef<HTMLDivElement>(null)
  usePostRead(slug, end)
  return (
    <>
      <article className="prose blog-post" lang={lang}>
        <Suspense>
          <Body components={mdxComponents} />
        </Suspense>
      </article>
      <div aria-hidden="true" ref={end} />
    </>
  )
}
