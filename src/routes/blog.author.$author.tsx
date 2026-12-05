import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { authorPath, getAuthor, postCount, postsByAuthor } from '#/blog'
import { AuthorCard, PostList } from '#/components/blog'
import { InstallBand } from '#/components/ui'
import { localPage } from '#/page-text'
import { m } from '#/paraglide/messages'
import { blogAuthor, pageHead } from '#/seo'
import { site } from '#/site'

export const Route = createFileRoute('/blog/author/$author')({
  loader: ({ params }) => {
    const author = getAuthor(params.author)
    if (!(author && postsByAuthor(author.id).length)) {
      throw notFound()
    }
    return author
  },
  head: ({ loaderData: author }) =>
    author
      ? pageHead({
          path: authorPath(author.id),
          tabTitle: m.blog_author_tab({ name: author.name, site: site.name }),
          title: m.blog_author_title({ name: author.name }),
          description: author.bio,
          ogType: 'profile',
          trail: [
            { name: localPage('blog').label, path: localPage('blog').path },
            { name: author.name, path: authorPath(author.id) },
          ],
          jsonLd: [blogAuthor(author)],
        })
      : {},
  component: AuthorPage,
})

function AuthorPage() {
  const author = Route.useLoaderData()
  const list = postsByAuthor(author.id)
  return (
    <>
      <header className="ph wrap blog-head">
        <Link className="blog-back mono-label" to="/blog">
          {m.blog_back()}
        </Link>
        <AuthorCard author={author} heading="h1" />
      </header>
      <section
        aria-label={m.blog_author_title({ name: author.name })}
        className="wrap blog-section"
      >
        <h2 className="mono-label blog-section-title">{postCount(list.length)}</h2>
        <PostList posts={list} />
      </section>
      <div className="blog-end" />
      <InstallBand />
    </>
  )
}
