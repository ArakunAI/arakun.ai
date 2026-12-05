# 2. Translate the site through POEditor, with Paraglide

Date: 2026-12-04. Status: accepted. The "No detection" point is replaced by [ADR 3](0003-pick-the-language-by-country.md). [ADR 4](0004-translate-the-blog.md) translates the blog too.

## Context

The site is English only. We want Dutch and Spanish, and more languages later, without
translating by hand inside components. Translators work in POEditor, so the strings need
a place POEditor can read and write, and we need to see which strings are missing.

The spec is WEBSITE-98 in Linear.

## Decision

- **Which pages:** the marketing pages and the parts every page shares are translated
  pages: home, features, download, pro, about, contact, privacy and the beta invite
  page. The blog, the docs, the changelog, the app mockups, the emails the contact form
  sends us and the files machines read (`llms.txt`, `robots.txt`, the feed, the install
  scripts) stay English.
- **URLs:** English, the source language, keeps the URLs it had. Every other language
  puts its code in front: `/nl/features`, `/es/features`. The route tree knows each page
  once, by its English path; the router's `rewrite` strips and adds the prefix.
  `src/site-language.ts` holds these rules and the list of translated pages.
- **No detection:** no redirect on `Accept-Language` and no remembered choice. A link
  opens the page it names. The footer switcher is the only way to change language.
- **Live languages** are a list in `src/site-language.ts`, changed by hand once a person
  has read all of a language. Until then its pages work but carry `noindex`, stay out of
  the sitemap and are not in the switcher.
- **Library:** Paraglide JS compiles `messages/<language>.json` into message functions.
  It has no runtime dependencies and the messages are tree-shaken. `src/i18n.ts` tells it
  the language from the URL; on the server, that is the request TanStack Start keeps per
  request. It loads its message format plugin from `node_modules`, not from a CDN, so
  the build needs no network and the lockfile pins the plugin.
- **Keys** are named by page or part and purpose (`home_hero_title`), never by the
  English text, so fixing an English typo keeps the translations.
- **POEditor** reads and writes the message files as Key-Value JSON. A workflow pushes the
  English terms on each merge to `main`; a weekly one opens a pull request with the
  translations, for a person to review. The build never calls POEditor.
- A string with no translation shows the English one.

## Consequences

- One route tree and one set of components for every language.
- A link to a translated page from a Dutch page stays Dutch without code at each link;
  a link to the blog opens the English blog.
- Moving from a Dutch page to an English-only page without a reload renders the layout
  again, because links keep the `href` they were built with.
- The message files are code: a test must catch a key English lacks, an unused key and
  a translation that drops a placeholder.
- Adding a language is a message file, its code in `siteLanguages` and `project.inlang`,
  then a review before it goes in `liveLanguages`.
