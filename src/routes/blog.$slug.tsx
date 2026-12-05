import { bodies } from 'virtual:blog/bodies'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import type { MDXContent } from 'mdx/types'
import type { LazyExoticComponent } from 'react'
import { lazy, Suspense, useRef } from 'react'
import { usePostRead } from '#/analytics'
import {
  bodyKey,
  getPost,
  postAuthors,
  postCategories,
  postPath,
  postTabTitle,
  relatedPosts,
} from '#/blog'
import { AuthorCard, Byline, CategoryChips, PostGrid, Toc, TocDisclosure } from '#/components/blog'
import { PostCoverArt } from '#/components/blog-covers'
import { loadFigures, mdxComponents } from '#/components/blog-mdx'
import { InstallBand } from '#/components/ui'
import { localPage } from '#/page-text'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { blogPosting, pageHead } from '#/seo'

// Published posts and their translations only, one chunk each (vite/blog.ts), so neither
// a draft nor another post's text ships with this page. Keyed by bodyKey.
const loaded = new Map<string, MDXContent>()
const lazyBodies = new Map<string, LazyExoticComponent<MDXContent>>()

/**
 * The loader fills `loaded`, so a page renders its body at once. A page the
 * browser hydrates from the server's HTML may not have run the loader there;
 * then the body loads lazily while React keeps the server's markup on screen.
 */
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

export const Route = createFileRoute('/blog/$slug')({
  loader: async ({ params }) => {
    const post = getPost(params.slug)
    const load = post ? bodies[bodyKey(post)] : undefined
    if (!(post && load)) {
      throw notFound()
    }
    const [body] = await Promise.all([load(), post.figures ? loadFigures() : null])
    loaded.set(bodyKey(post), body.default)
    return post
  },
  head: ({ loaderData: post }) =>
    post
      ? pageHead({
          path: postPath(post.slug),
          tabTitle: postTabTitle(post.seoTitle ?? post.title),
          title: post.title,
          description: post.description,
          ogType: 'article',
          trail: [
            { name: localPage('blog').label, path: localPage('blog').path },
            { name: post.title, path: postPath(post.slug) },
          ],
          jsonLd: [blogPosting(post)],
        })
      : {},
  component: BlogPostPage,
})

function BlogPostPage() {
  const post = Route.useLoaderData()
  const Body = bodyOf(bodyKey(post))
  // A post with no translation yet shows in English on a translated page.
  const lang = post.language === getLocale() ? undefined : post.language
  const related = relatedPosts(post)
  const end = useRef<HTMLDivElement>(null)
  usePostRead(post.slug, end)
  return (
    <>
      <div aria-hidden="true" className="read-progress" />
      <header className="wrap post-head">
        <Link className="blog-back mono-label" to="/blog">
          {m.blog_back()}
        </Link>
        <CategoryChips categories={postCategories(post)} />
        <h1 lang={lang}>{post.title}</h1>
        <p className="lead" lang={lang}>
          {post.description}
        </p>
        <Byline post={post} showUpdated />
      </header>
      <div className="wrap post-head-cover">
        <PostCoverArt fit="wide" name={post.cover} />
      </div>

      <div className="wrap blog-body">
        <aside className="blog-aside">
          <Toc entries={post.toc} />
        </aside>
        <TocDisclosure entries={post.toc} />
        <article className="prose blog-post" lang={lang}>
          <Suspense>
            <Body components={mdxComponents} />
          </Suspense>
        </article>
        <div aria-hidden="true" ref={end} />
      </div>

      <InstallBand peek section="post-end" />

      <footer className="wrap blog-foot">
        <h2 className="mono-label blog-section-title">{m.blog_written_by()}</h2>
        <div className="author-list">
          {postAuthors(post).map((author) => (
            <AuthorCard author={author} key={author.id} />
          ))}
        </div>
        {related.length ? (
          <section aria-label={m.blog_related()} className="blog-related">
            <h2 className="mono-label blog-section-title">{m.blog_keep_reading()}</h2>
            <PostGrid posts={related} />
          </section>
        ) : null}
      </footer>
    </>
  )
}
