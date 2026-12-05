import { posts as englishPosts, translations } from 'virtual:blog/posts'
import type { Author, AuthorId, Category, CategoryId } from '#/blog-data'
import { authors, categories } from '#/blog-data'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { SiteLanguage } from '#/site-language'
import { intlLocales, sourceLanguage } from '#/site-language'

export type { Author, Category } from '#/blog-data'
export { postTabTitle } from '#/blog-data'

export interface TocEntry {
  id: string
  text: string
}

/** A post's frontmatter, plus what the build works out from its text. See vite/blog.ts. */
export interface PostMeta {
  authors: AuthorId[]
  /** A shorter title for the link preview card, when the full one is too long for it. */
  cardTitle?: string
  categories: CategoryId[]
  /** The post's cover, by name (src/covers.ts). Without it the card and the page show the raccoon. */
  cover?: string
  description: string
  draft: boolean
  featured: boolean
  /** Uses a component from src/components/blog-figures.tsx, so its page loads that code. */
  figures: boolean
  /** The language of the title, description and body: the page's, or English when the post has no translation. */
  language: SiteLanguage
  published: string
  readingMinutes: number
  /** A shorter title for search results and the tab, when the full one is too long for them. */
  seoTitle?: string
  slug: string
  title: string
  toc: TocEntry[]
  updated: string
}

/** The text a translation (content/blog/<language>/<slug>.mdx) gives a post. See vite/blog.ts. */
export type PostTranslation = Pick<
  PostMeta,
  'cardTitle' | 'description' | 'figures' | 'readingMinutes' | 'seoTitle' | 'slug' | 'title' | 'toc'
>

/** Every published post in English, newest first: for the sitemap and the files machines read. */
export const posts: PostMeta[] = englishPosts.map((post) => ({ ...post, language: sourceLanguage }))

const postsByLanguage = new Map<SiteLanguage, PostMeta[]>([[sourceLanguage, posts]])

/**
 * Every published post for a page in a language, newest first: its translation where it has
 * one, or else the English post, as a missing message shows the English text.
 */
export function localPosts(language: SiteLanguage = getLocale()): PostMeta[] {
  let list = postsByLanguage.get(language)
  if (!list) {
    const translated = translations[language] ?? {}
    list = posts.map((post) => {
      const translation = translated[post.slug]
      return translation
        ? { ...post, cardTitle: undefined, seoTitle: undefined, ...translation, language }
        : post
    })
    postsByLanguage.set(language, list)
  }
  return list
}

/** The key of a post's body in virtual:blog/bodies: the slug, after the language for a translation. */
export const bodyKey = (post: PostMeta) =>
  post.language === sourceLanguage ? post.slug : `${post.language}/${post.slug}`

export const getPost = (slug: string, language: SiteLanguage = getLocale()) =>
  localPosts(language).find((post) => post.slug === slug)

// The roles, bios and category text in the page's language. blog-data.ts keeps the English
// for the build and the files machines read; a change to the English goes in both.
const authorText: Record<AuthorId, { bio: () => string; role: () => string }> = {
  'arakun-team': { role: m.blog_author_arakun_team_role, bio: m.blog_author_arakun_team_bio },
  'rik-visser': { role: m.blog_author_rik_visser_role, bio: m.blog_author_rik_visser_bio },
  'karlo-aldrete': { role: m.blog_author_karlo_aldrete_role, bio: m.blog_author_karlo_aldrete_bio },
}

const categoryText: Record<CategoryId, { description: () => string; label: () => string }> = {
  benchmarks: {
    label: m.blog_category_benchmarks_label,
    description: m.blog_category_benchmarks_description,
  },
  performance: {
    label: m.blog_category_performance_label,
    description: m.blog_category_performance_description,
  },
  engineering: {
    label: m.blog_category_engineering_label,
    description: m.blog_category_engineering_description,
  },
  product: {
    label: m.blog_category_product_label,
    description: m.blog_category_product_description,
  },
}

/** An author with their role and bio in the page's language. */
export const localAuthor = (author: Author): Author => {
  const text = authorText[author.id as AuthorId]
  return { ...author, role: text.role(), bio: text.bio() }
}

/** A category with its label and description in the page's language. */
export const localCategory = (category: Category): Category => {
  const text = categoryText[category.id as CategoryId]
  return { ...category, label: text.label(), description: text.description() }
}

export const getAuthor = (id: string): Author | undefined =>
  Object.hasOwn(authors, id) ? localAuthor(authors[id as AuthorId]) : undefined
export const getCategory = (id: string): Category | undefined =>
  Object.hasOwn(categories, id) ? localCategory(categories[id as CategoryId]) : undefined

export const postPath = (slug: string) => `/blog/${slug}`
export const authorPath = (id: string) => `/blog/author/${id}`
export const categoryPath = (id: string) => `/blog/category/${id}`

export const postAuthors = (post: PostMeta): Author[] =>
  post.authors.map((id) => localAuthor(authors[id]))
export const postCategories = (post: PostMeta): Category[] =>
  post.categories.map((id) => localCategory(categories[id]))

export const postsByAuthor = (id: string, language?: SiteLanguage) =>
  localPosts(language).filter((post) => post.authors.includes(id as AuthorId))
export const postsInCategory = (id: string, language?: SiteLanguage) =>
  localPosts(language).filter((post) => post.categories.includes(id as CategoryId))

/** Authors and categories with at least one post: the only ones that get a page. In English. */
export const activeAuthors = Object.values(authors as Record<string, Author>).filter(
  (author) => postsByAuthor(author.id, sourceLanguage).length > 0
)
export const activeCategories = Object.values(categories as Record<string, Category>).filter(
  (category) => postsInCategory(category.id, sourceLanguage).length > 0
)

/** "1 post", "4 posts", in the page's language. */
export const postCount = (count: number) =>
  count === 1 ? m.blog_posts_one({ count }) : m.blog_posts_other({ count })

/** The post the overview leads with: the newest one marked featured, or else the newest. */
export const featuredPost = (language?: SiteLanguage): PostMeta | undefined => {
  const list = localPosts(language)
  return list.find((post) => post.featured) ?? list[0]
}

/** Up to `count` other posts, the ones sharing the most categories first, then the newest. */
export function relatedPosts(post: PostMeta, count = 3): PostMeta[] {
  const shared = (other: PostMeta) =>
    other.categories.filter((id) => post.categories.includes(id)).length
  // The page's language, which an untranslated post (in English) doesn't tell.
  return localPosts()
    .filter((other) => other.slug !== post.slug)
    .map((other) => ({ other, score: shared(other) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.other.published.localeCompare(a.other.published))
    .slice(0, count)
    .map(({ other }) => other)
}

/** "November 22, 2026" from "2026-11-22", or "22 november 2026" on a Dutch page. */
export const formatDay = (iso: string, language: SiteLanguage = getLocale()) =>
  new Intl.DateTimeFormat(intlLocales[language], { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(`${iso}T00:00:00Z`)
  )

/** "November 2026" from "2026-11". */
export const formatMonth = (iso: string, language: SiteLanguage = getLocale()) =>
  new Intl.DateTimeFormat(intlLocales[language], {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${iso}-01T00:00:00Z`))
