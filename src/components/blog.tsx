import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import type { Author, Category, PostMeta, TocEntry } from '#/blog'
import {
  activeCategories,
  formatDay,
  formatMonth,
  postAuthors,
  postCategories,
  postPath,
  posts,
  postsInCategory,
} from '#/blog'
import { ogImagePath, ogThumbPath, ogThumbWidth } from '#/seo'
import { useGlideToHash } from './ui'

const initials = (name: string) =>
  name
    .split(' ')
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

export function Avatar({ author, size = 'md' }: { author: Author; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span aria-hidden="true" className="avatar" data-size={size}>
      {author.avatar ? (
        <img alt="" height={96} src={author.avatar} width={96} />
      ) : (
        initials(author.name)
      )}
    </span>
  )
}

/** "A", "A and B", "A, B and C". */
function separator(i: number, count: number) {
  if (i === 0) {
    return null
  }
  return i === count - 1 ? ' and ' : ', '
}

function AuthorNames({ authors }: { authors: Author[] }) {
  return (
    <span className="byline-names">
      {authors.map((author, i) => (
        <span key={author.id}>
          {separator(i, authors.length)}
          <Link params={{ author: author.id }} to="/blog/author/$author">
            {author.name}
          </Link>
        </span>
      ))}
    </span>
  )
}

/** Who wrote a post, and when: avatars, names, date and reading time. */
export function Byline({ post, showUpdated }: { post: PostMeta; showUpdated?: boolean }) {
  const authors = postAuthors(post)
  return (
    <div className="byline">
      <span className="avatar-stack">
        {authors.map((author) => (
          <Avatar author={author} key={author.id} />
        ))}
      </span>
      <div className="byline-text">
        <AuthorNames authors={authors} />
        <span className="byline-meta mono-label">
          <time dateTime={post.published}>{formatDay(post.published)}</time>
          <span>{post.readingMinutes} min read</span>
          {showUpdated && post.updated !== post.published ? (
            <span>
              Updated <time dateTime={post.updated}>{formatDay(post.updated)}</time>
            </span>
          ) : null}
        </span>
      </div>
    </div>
  )
}

export function CategoryChips({ categories }: { categories: Category[] }) {
  return (
    <ul className="chips">
      {categories.map((category) => (
        <li key={category.id}>
          <Link className="chip" params={{ category: category.id }} to="/blog/category/$category">
            {category.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** All posts, then one link per category that has posts, with how many. */
export function CategoryNav({ current }: { current?: string }) {
  return (
    <nav aria-label="Blog categories" className="blog-filter wrap">
      <ul className="chips">
        <li>
          <Link className="chip" data-active={current ? undefined : 'true'} to="/blog">
            All <span className="chip-count">{posts.length}</span>
          </Link>
        </li>
        {activeCategories.map((category) => (
          <li key={category.id}>
            <Link
              className="chip"
              data-active={current === category.id ? 'true' : undefined}
              params={{ category: category.id }}
              to="/blog/category/$category"
            >
              {category.label}{' '}
              <span className="chip-count">{postsInCategory(category.id).length}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** `eager`: the cover is in the first screen, so it loads at once and before other images. */
function Cover({
  post,
  eager,
  size = 'card',
}: {
  post: PostMeta
  eager?: boolean
  size?: 'card' | 'thumb'
}) {
  return (
    <Link
      aria-label={post.title}
      className="post-cover"
      data-size={size}
      params={{ slug: post.slug }}
      tabIndex={-1}
      to="/blog/$slug"
    >
      <img
        alt=""
        decoding="async"
        fetchPriority={eager ? 'high' : undefined}
        height={630}
        loading={eager ? undefined : 'lazy'}
        // A thumb is 240px beside its row until the row stacks; a card is at most about 700px.
        sizes={
          size === 'thumb' ? '(max-width: 640px) 100vw, 240px' : '(max-width: 900px) 100vw, 700px'
        }
        src={ogImagePath(postPath(post.slug))}
        srcSet={`${ogThumbPath(postPath(post.slug))} ${ogThumbWidth}w, ${ogImagePath(postPath(post.slug))} 1200w`}
        suppressHydrationWarning
        width={1200}
      />
    </Link>
  )
}

/** A post in a list: cover, categories, title, description and byline. */
export function PostCard({ post, eager }: { post: PostMeta; eager?: boolean }) {
  return (
    <article className="post-card">
      <Cover eager={eager} post={post} />
      <div className="post-card-body">
        <CategoryChips categories={postCategories(post)} />
        <h3>
          <Link params={{ slug: post.slug }} to="/blog/$slug">
            {post.title}
          </Link>
        </h3>
        <p>{post.description}</p>
        <Byline post={post} />
      </div>
    </article>
  )
}

/** The post the overview leads with, cover beside the text on wide screens. */
export function FeaturedPost({ post }: { post: PostMeta }) {
  return (
    <article className="post-featured wrap">
      <Cover eager post={post} />
      <div className="post-featured-body">
        <span className="mono-label post-featured-label">Latest</span>
        <CategoryChips categories={postCategories(post)} />
        <h2>
          <Link params={{ slug: post.slug }} to="/blog/$slug">
            {post.title}
          </Link>
        </h2>
        <p className="lead">{post.description}</p>
        <Byline post={post} />
        <Link className="more mono-label" params={{ slug: post.slug }} to="/blog/$slug">
          Read article →
        </Link>
      </div>
    </article>
  )
}

/** `eagerFirst`: the grid opens the page, so its first cover is in the first screen. */
export function PostGrid({ posts: list, eagerFirst }: { posts: PostMeta[]; eagerFirst?: boolean }) {
  return (
    <div className="post-grid">
      {list.map((post, i) => (
        <PostCard eager={eagerFirst && i === 0} key={post.slug} post={post} />
      ))}
    </div>
  )
}

/** The author's photo, name, role, bio and links: under each post and on their page. */
export function AuthorCard({ author, heading = 'h3' }: { author: Author; heading?: 'h1' | 'h3' }) {
  const Name = heading
  return (
    <section className="author-card" data-page={heading === 'h1' ? 'true' : undefined}>
      <Avatar author={author} size="lg" />
      <div className="author-card-text">
        <Name>
          {heading === 'h1' ? (
            author.name
          ) : (
            <Link params={{ author: author.id }} to="/blog/author/$author">
              {author.name}
            </Link>
          )}
        </Name>
        <span className="mono-label author-role">{author.role}</span>
        <p>{author.bio}</p>
        {author.links.length ? (
          <ul className="author-links">
            {author.links.map((link) => (
              <li key={link.url}>
                <a href={link.url} rel="noopener me" target="_blank">
                  {link.label} ↗
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  )
}

/** A post as one row of the list: date, title, description, byline and a small cover. */
function PostRow({ post, eager }: { post: PostMeta; eager?: boolean }) {
  return (
    <article className="post-row">
      <time className="mono-label post-row-date" dateTime={post.published}>
        {formatDay(post.published)}
      </time>
      <div className="post-row-body">
        <h3>
          <Link params={{ slug: post.slug }} to="/blog/$slug">
            {post.title}
          </Link>
        </h3>
        <p>{post.description}</p>
        <div className="post-row-meta">
          <Byline post={post} />
          <CategoryChips categories={postCategories(post)} />
        </div>
      </div>
      <Cover eager={eager} post={post} size="thumb" />
    </article>
  )
}

/** Posts are newest first, so one pass groups them by month in order. */
function byMonth(list: PostMeta[]) {
  const groups: { month: string; posts: PostMeta[] }[] = []
  for (const post of list) {
    const month = post.published.slice(0, 7)
    const last = groups.at(-1)
    if (last?.month === month) {
      last.posts.push(post)
    } else {
      groups.push({ month, posts: [post] })
    }
  }
  return groups
}

/**
 * Posts as a dated list, grouped by month, like a changelog. A list reads well with
 * a few posts and with many, where a grid of three looks empty.
 * `eagerFirst`: the list opens the page, so its first cover is in the first screen.
 */
export function PostList({ posts: list, eagerFirst }: { posts: PostMeta[]; eagerFirst?: boolean }) {
  return (
    <div className="post-list">
      {byMonth(list).map((group, g) => (
        <section aria-label={formatMonth(group.month)} className="post-month" key={group.month}>
          <h3 className="mono-label post-month-title">{formatMonth(group.month)}</h3>
          <div className="post-month-rows">
            {group.posts.map((post, i) => (
              <PostRow eager={eagerFirst && g === 0 && i === 0} key={post.slug} post={post} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

/** The id of the heading being read: the last one past the top fifth of the screen. */
function useActiveHeading(entries: TocEntry[]) {
  const [active, setActive] = useState(entries[0]?.id)
  useEffect(() => {
    const headings = entries
      .map((entry) => document.querySelector<HTMLElement>(`#${CSS.escape(entry.id)}`))
      .filter((el): el is HTMLElement => el !== null)
    const observer = new IntersectionObserver(
      (seen) => {
        const visible = seen.filter((entry) => entry.isIntersecting)
        if (visible[0]) {
          setActive(visible[0].target.id)
        }
      },
      { rootMargin: '0px 0px -80% 0px' }
    )
    for (const heading of headings) {
      observer.observe(heading)
    }
    return () => observer.disconnect()
  }, [entries])
  return active
}

function TocList({ entries, active }: { active?: string; entries: TocEntry[] }) {
  const glideToHash = useGlideToHash()
  return (
    <ol>
      {entries.map((entry) => (
        <li key={entry.id}>
          <a
            aria-current={active === entry.id ? 'location' : undefined}
            href={`#${entry.id}`}
            onClick={glideToHash}
          >
            {entry.text}
          </a>
        </li>
      ))}
    </ol>
  )
}

/**
 * Hides the rail while a wide figure passes under it: they share the left margin, and
 * text over a chart reads as neither.
 */
function useClearOfBreakouts() {
  const ref = useRef<HTMLElement>(null)
  const [covered, setCovered] = useState(false)
  useEffect(() => {
    const rail = ref.current
    const figures = document.querySelectorAll('.blog-post [data-breakout]')
    if (!(rail && figures.length)) {
      return
    }
    // Only the band of the window the rail sits in once it sticks counts. Its position at
    // load is further down the page, so it's worked out from the sticky offset instead.
    const top = Number.parseFloat(getComputedStyle(rail).top) || 0
    const bottom = top + rail.offsetHeight
    const under = new Set<Element>()
    const observer = new IntersectionObserver(
      (seen) => {
        for (const entry of seen) {
          if (entry.isIntersecting) {
            under.add(entry.target)
          } else {
            under.delete(entry.target)
          }
        }
        setCovered(under.size > 0)
      },
      {
        rootMargin: `-${Math.round(top)}px 0px -${Math.max(0, Math.round(innerHeight - bottom))}px 0px`,
      }
    )
    for (const figure of figures) {
      observer.observe(figure)
    }
    return () => observer.disconnect()
  }, [])
  return { ref, covered }
}

/**
 * "On this page" in the left margin on wide screens, with the section being read
 * marked. It reads the headings the build gave ids to, so it lists what the article shows.
 */
export function Toc({ entries }: { entries: TocEntry[] }) {
  const active = useActiveHeading(entries)
  const { ref, covered } = useClearOfBreakouts()
  if (entries.length < 2) {
    return null
  }
  return (
    <nav
      aria-label="On this page"
      className="toc"
      data-covered={covered ? 'true' : undefined}
      ref={ref}
    >
      <p className="mono-label toc-title">On this page</p>
      <TocList active={active} entries={entries} />
    </nav>
  )
}

/** The same contents, folded above the article on screens without room for the rail. */
export function TocDisclosure({ entries }: { entries: TocEntry[] }) {
  if (entries.length < 2) {
    return null
  }
  return (
    <details className="toc-fold">
      <summary className="mono-label">On this page</summary>
      <nav aria-label="On this page">
        <TocList entries={entries} />
      </nav>
    </details>
  )
}
