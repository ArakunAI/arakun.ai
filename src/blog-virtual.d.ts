// Built by vite/blog.ts from content/blog/*.mdx and content/blog/<language>/*.mdx.

declare module 'virtual:blog/posts' {
  export const posts: Omit<import('./blog').PostMeta, 'language'>[]
  /** Each language's translated posts, by slug. */
  export const translations: Record<string, Record<string, import('./blog').PostTranslation>>
}

declare module 'virtual:blog/bodies' {
  /** Loads each published post's article body, by slug, and each translation's, by <language>/<slug>. */
  export const bodies: Record<string, () => Promise<{ default: import('mdx/types').MDXContent }>>
}

declare module 'virtual:blog/markdown' {
  /** Each post as plain Markdown, by slug. */
  export const markdown: Record<string, string>
}
