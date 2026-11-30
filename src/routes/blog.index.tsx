import { createFileRoute } from '@tanstack/react-router'
import { featuredPost, posts } from '#/blog'
import { CategoryNav, FeaturedPost, PostList } from '#/components/blog'
import { InstallBand, PageHeader } from '#/components/ui'
import { innerPageHead } from '#/seo'
import { pages } from '#/site'

const page = pages.blog

export const Route = createFileRoute('/blog/')({
  head: () => innerPageHead(page),
  component: BlogIndex,
})

function BlogIndex() {
  const featured = featuredPost()
  const rest = posts.filter((post) => post !== featured)
  return (
    <>
      <PageHeader {...page} fact={`${posts.length} ${posts.length === 1 ? 'post' : 'posts'}`} />
      <CategoryNav />
      {featured ? <FeaturedPost post={featured} /> : null}
      {rest.length ? (
        <section aria-label="More posts" className="wrap blog-section">
          <h2 className="mono-label blog-section-title">More posts</h2>
          <PostList posts={rest} />
        </section>
      ) : null}
      <div className="blog-end" />
      <InstallBand />
    </>
  )
}
