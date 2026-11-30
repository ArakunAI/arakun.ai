// Built by vite/docs.ts from docs/docs.json and docs/*.mdx.

declare module 'virtual:docs/pages' {
  /** The sidebar: docs.json's groups, each icon as SVG markup. */
  export const groups: { group: string; icon: string; pages: string[] }[]
  /** Each page's title, description and contents, by slug. */
  export const pages: Record<string, import('../vite/docs').DocsPageMeta>
}

declare module 'virtual:docs/bodies' {
  /** Loads each page's body, by slug. */
  export const bodies: Record<string, () => Promise<{ default: import('mdx/types').MDXContent }>>
}

declare module 'virtual:docs/markdown' {
  /** Each page as plain Markdown for agents, by slug. Only the server imports it. */
  export const markdown: Record<string, string>
}
