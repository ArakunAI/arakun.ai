import { createFileRoute, notFound } from '@tanstack/react-router'
import { categoryPath, getCategory, postCount, postsInCategory } from '#/blog'
import { CategoryNav, PostList } from '#/components/blog'
import { InstallBand, PageHeader } from '#/components/ui'
import { localPage } from '#/page-text'
import { m } from '#/paraglide/messages'
import { pageHead } from '#/seo'
import { site } from '#/site'

export const Route = createFileRoute('/blog/category/$category')({
  loader: ({ params }) => {
    const category = getCategory(params.category)
    if (!(category && postsInCategory(category.id).length)) {
      throw notFound()
    }
    return category
  },
  head: ({ loaderData: category }) =>
    category
      ? pageHead({
          path: categoryPath(category.id),
          tabTitle: m.blog_category_tab({ category: category.label, site: site.name }),
          title: m.blog_category_title({ category: category.label }),
          description: category.description,
          trail: [
            { name: localPage('blog').label, path: localPage('blog').path },
            { name: category.label, path: categoryPath(category.id) },
          ],
        })
      : {},
  component: CategoryPage,
})

function CategoryPage() {
  const category = Route.useLoaderData()
  const list = postsInCategory(category.id)
  return (
    <>
      <PageHeader
        fact={postCount(list.length)}
        label={localPage('blog').label}
        lead={category.description}
        title={category.label}
      />
      <CategoryNav current={category.id} />
      <section
        aria-label={m.blog_category_title({ category: category.label })}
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
