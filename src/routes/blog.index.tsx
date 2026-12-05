import { createFileRoute } from '@tanstack/react-router'
import { featuredPost, localPosts, postCount } from '#/blog'
import { CategoryNav, FeaturedPost, PostList } from '#/components/blog'
import { InstallBand, PageHeader } from '#/components/ui'
import { localPage } from '#/page-text'
import { m } from '#/paraglide/messages'
import { innerPageHead } from '#/seo'

export const Route = createFileRoute('/blog/')({
  head: () => innerPageHead(localPage('blog')),
  component: BlogIndex,
})

function BlogIndex() {
  const posts = localPosts()
  const featured = featuredPost()
  const rest = posts.filter((post) => post !== featured)
  return (
    <>
      <PageHeader {...localPage('blog')} fact={postCount(posts.length)} />
      <CategoryNav />
      {featured ? <FeaturedPost post={featured} /> : null}
      {rest.length ? (
        <section aria-label={m.blog_more_posts()} className="wrap blog-section">
          <h2 className="mono-label blog-section-title">{m.blog_more_posts()}</h2>
          <PostList posts={rest} />
        </section>
      ) : null}
      <div className="blog-end" />
      <InstallBand />
    </>
  )
}
