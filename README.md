<img src="public/brand/app-icon.svg" width="64" height="64" alt="">

# arakun-website

The website for Arakun: the native app for Claude Code. No Electron.

Built with [TanStack Start](https://tanstack.com/start) and deployed to
[Cloudflare Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/).
The design comes from the Doop canvases "Website Design" and "Brandbook".

## Commands

| Command           | What it does                                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm dev`        | Runs the site at http://localhost:3000 in the Workers runtime.                                                                                                                                   |
| `pnpm build`      | Builds the Worker and its static assets into `.cloudflare/output/`, then checks the build: no source map the site would serve, no value shaped like a secret (`workers-bundle-check.config.ts`). |
| `pnpm preview`    | Builds, then serves the production build locally.                                                                                                                                                |
| `pnpm typecheck`  | Runs TypeScript without emitting.                                                                                                                                                                |
| `pnpm run deploy` | Builds and deploys with the `cf` CLI, by hand. Needs `pnpm exec cf auth login` first. Not `pnpm deploy`, which is a pnpm command of its own.                                                     |

## Where things are

- `src/site.ts`: the facts and links every page shares (license, install URL, GitHub URLs, and the fallback version and download URLs).
- `docs/`, `src/docs-data.ts`, `src/docs.ts`, `vite/docs.ts`, `src/components/docs*.tsx`: the docs at arakun.ai/docs, Mintlify-format pages written from the app's README at github.com/ArakunAI/arakun. See "Writing docs" below.
- `src/styles.css`: the Brandbook tokens and every component's styles. Dark is the default; light is `data-theme="light"` on `<html>`.
- `src/routes/`: one file per page (`index`, `features`, `download`, `changelog`, `privacy`, `contact`, and the `blog.*` pages).
- `src/contact.ts`, `src/contact-send.ts`, `src/contact-delivery.ts`, `src/components/contact.tsx`: the contact form. See "The contact form" below.
- `src/routes/help.index.tsx`, `src/routes/help.tickets.tsx`, `src/components/help.tsx`, `src/components/help-tickets.tsx`, `src/support-portal.ts`: the help center at /help (the docs by group, and the ways to reach a person) and /help/tickets, where a visitor reads and answers their tickets. See "The help center and the support chat" below.
- `src/support-chat.ts`, `src/support-config.ts`, `src/components/SupportChat.tsx`: the support chat in the corner of every page.
- `content/blog/`, `src/blog-data.ts`, `src/blog.ts`, `vite/blog.ts`, `src/components/blog*.tsx`: the blog. See "Writing a blog post" below.
- `src/releases.ts`, `src/release-entry.ts`, `src/release-notes.ts`, `src/components/Markdown.tsx`: the GitHub sync of the changelog, the version and the downloads, and each release's changelog entry (see below).
- `src/site-language.ts`, `src/i18n.ts`, `messages/`, `project.inlang/`: the site's languages. See "Translating the site" below.
- `src/components/ui.tsx`: buttons, the install line, cards and other shared pieces.
- `src/components/chrome.tsx`: the sticky header, the theme switch and the footer.
- `src/router.tsx`, `vite.config.ts`: [deploy-watch](https://github.com/rivi-software/tools/tree/main/packages/deploy-watch#readme) moves a tab left open across a deploy onto the new build at its next page change. A build in CI is named after its commit; `pnpm run deploy` by hand names it after `HEAD`.
- `src/components/HeroRaccoon.tsx`: the animated mascot in the home hero.
- `src/components/Celebrate.tsx`: the toast and ASCII burst after a download or copy.
- `public/img/`: real captures of the app, one per theme.
- `src/routes/vote.index.tsx`, `src/routes/vote.admin.tsx`, `src/components/vote/`, `src/vote.css`, `src/live.ts`: the live poll at /vote for talks, with a demo per answer, and its admin page. The poll itself is the `arakun-live` Worker in `live/` (see `live/README.md`).

## The help center and the support chat

The support chat, /help/tickets and the contact form's help topic can run on one of two
inboxes. Which one is a Worker setting, so the switch needs no code change.

- **PostHog Support** is the fallback, when `SUPSYS_URL` is removed: the chat talks to it from the browser with
  `POSTHOG_SUPPORT_TOKEN`, and the contact form opens an email ticket there. /help/tickets
  then says that answers come by email.
- **Our own support system (Supsys)** takes over while `SUPSYS_URL` in `cloudflare.config.ts`
  holds its origin (`https://support.arakun.ai`), as it does now. The chat is then a live chat: a person
  answers while one of the team is online, and when nobody is, the message becomes a
  ticket and the answer comes by email. The chat's header says which it is.
  /help/tickets lists the tickets this browser's session reaches and shows one with its
  thread, a reply box and, once it is solved, a rating. The link in each email Supsys
  sends about a ticket opens that session. With the secret `SUPSYS_FORMS_TOKEN`
  (`pnpm exec cf workers secrets update SUPSYS_FORMS_TOKEN --worker arakun-website`, Supsys's `FORMS_API_TOKEN`) the contact
  form's help topic opens its ticket there too.

Supsys must name this site: its `WEBSITE_URL` is `https://arakun.ai` and its
`HELP_CENTER_URL` is `https://arakun.ai/help`, so it answers this origin's requests and
its emails link to /help/tickets. Its session cookie lives on support.arakun.ai, the same
site as arakun.ai, so the browser sends it with each call.

On a dev server the chat answers by itself and opens nothing, and /help/tickets has no
tickets to show.

## Writing docs

The docs are Mintlify-format MDX in `docs/`, and this site renders them at
`/docs/<slug>` (`vite/docs.ts`, `src/components/docs.tsx`). Mintlify stays connected to
the repo: its agent writes and updates pages and opens pull requests, and it builds a
preview on its own domain. So a page must work for both. See
`agents/adr/0001-render-the-docs-on-the-site.md`.

- **Add a page:** add `docs/<slug>.mdx` with a `title` and a `description`, then put
  `<slug>` in its group in `docs/docs.json`. It is served at `/docs/<slug>`. Link to it
  as `/<slug>`, the way Mintlify wants; the site moves links under `/docs`.
- **Facts:** `variables` in `docs/docs.json` hold the facts `src/site.ts` holds. Write
  `{{version}}`, `{{installUrl}}` and so on in a page. Each must equal its match in
  `docsVariables` (`src/docs-data.ts`), or the build fails. Mintlify does not fill them
  in inside a link's URL, so write those URLs out.
- **Components:** `<Note>`, `<Tip>`, `<Warning>`, `<Danger>`, `<Check>`, `<Steps>` with
  `<Step title="…">`, `<Tabs>` with `<Tab title="…">`, `<Columns>` with `<Card>`,
  `<AccordionGroup>` with `<Accordion>`, `<CodeGroup>`, `<Frame>`, `<ParamField>` and
  `<kbd>`. The build fails on any other. For a video, write
  `<video src="https://…/video.m3u8" title="…" />`: Mintlify plays it as a plain video, and
  this site plays it in `HlsPlayer`, which streams in every browser. To add one, build it in
  `src/components/docs-mdx.tsx`, then list it in `docsComponents` (`src/docs-data.ts`)
  and in `docs/.mintlify/AGENTS.md`, which Mintlify's agent reads. Leave a blank line
  inside a component around Markdown.
- **Checks:** the build also fails on a page missing from `docs/docs.json`, a link to a
  page that doesn't exist and an unknown lucide icon name.
- **Search and the assistant:** ⌘K on a docs page searches the pages and answers
  questions, through Mintlify's API (`src/docs-search.ts`). The Worker needs the
  assistant key from Mintlify's dashboard (API keys, `mint_dsc_…`):
  `pnpm exec cf workers secrets update MINTLIFY_ASSISTANT_KEY --worker arakun-website`. For `pnpm dev`, put it in `.dev.vars`.
  Each visitor gets 60 searches and 10 questions a minute (the rate limit
  bindings in `cloudflare.config.ts`); set a spending cap in Mintlify's dashboard too.
- **For agents:** each page is also Markdown, at `/docs/<slug>.md` or with
  `Accept: text/markdown`. `/docs/llms.txt` lists them, and `/docs/llms-full.txt` holds all
  of them. `docsMarkdown` in `vite/docs.ts` says how each component reads as Markdown.
- **docs.arakun.dev:** a custom domain of the Worker (`domains` in `cloudflare.config.ts`). The
  Worker sends every request on that name to the same path under `/docs`, with a 301
  (`src/start.ts`).
- **Look:** `src/styles.css` (the Docs section) styles the pages. `docs/docs.json`,
  `docs/logo/` and `docs/style.css` style only Mintlify's preview.

```sh
cd docs
npx mint dev        # http://localhost:3000
npx mint validate   # what Mintlify checks before it deploys
npx mint broken-links
```

## Writing a blog post

A post is one MDX file, `content/blog/<slug>.mdx`. The file name is its URL: `/blog/<slug>`.

```mdx
---
title: The full title, shown on the page
seoTitle: A title for search results and the tab, when "<title> · Arakun" is over 60 characters
cardTitle: A short title for the link preview card (optional)
description: One or two sentences for the overview, search results and the preview card.
published: 2026-11-22
updated: 2026-11-22 # optional, when you change a published post
authors: [arakun-team]
categories: [benchmarks, performance]
featured: true # optional: the overview leads with the newest featured post
cover: benchmark # optional: the post's cover art, from src/covers.ts
draft: true # optional: shows in `pnpm dev`, left out of every build
---

## A section

Text in Markdown. `##` headings become the "On this page" list.
```

- **Authors and categories** live in `src/blog-data.ts`. Add an author there (name, role, a short bio, links and a square avatar under `public/blog/authors/`) before you name them in a post. The build fails on an author or category id it does not know.
- **Components** work without an import: `BarChart`, `Callout`, `StatGrid` with `Stat`, `Figure`, `DataTable`, `Release`, `HlsPlayer` (a video with sound, streamed from an `.m3u8` manifest such as Cloudflare Stream's, that streams nothing until the reader presses play; a Cloudflare Stream video gets its poster from Stream) and `XPost` (a post on X, such as a video, that loads X's player only when the reader presses its button). `src/components/blog-mdx.tsx` documents each one. Put a post's images under `public/blog/<slug>/`.
- **Showing the app:** `AppMock` plays one session in a small Arakun window, `Terminal` types commands and prints their output, `BeforeAfter` compares two images with a slider, `Tabs` holds one code block per tab, and `Video` plays a short silent clip while it is on screen. A `Figure` opens full size when clicked. Use `AppMock` before `Video`, and show only what the app really does. `src/components/blog-figures.tsx` documents each one.
- **Cover:** `cover` names an entry in `src/covers.ts`. Each entry is a template (`bars`, `layers`, `consent` or `player`) and the data it draws. The build draws it twice: the dark link preview card (`vite/og-art.ts`) and the cover under the title and in the blog lists (`src/components/blog-covers.tsx`), which follows the theme and animates once. For a new post, add an entry with an existing template and your own data. If none fits, add a template: its type in `src/covers.ts`, then a drawing in both files, with the same sizes. A post without a cover shows the raccoon.
- **Width:** the text runs in a column about 680px wide. A `Figure` with `breakout="wide"` runs up to about 1080px, and `breakout="full"` reaches the window's edges.
- **Motion:** `BarChart`, `Stat`, `Flow`, `Layers` and `DataTable` play once as they scroll into view, and show the finished figure to readers who turn motion off. There is nothing to set.
- **New component:** add it to `mdxComponents` in `src/components/blog-mdx.tsx` and give it a plain Markdown form in `asMarkdown` in `vite/blog.ts`. Agents that ask for `/blog/<slug>` as Markdown get that form, and the build fails on a component without one.
- Reading time, the contents list, the link preview card, the sitemap entry and the author and category pages all come from the file. Nothing else needs a change.
- Never write an Arakun version URL into a post: use `<Release version="v0.18.1" />`.
- **Translations:** a post in Dutch or Spanish is `content/blog/nl/<slug>.mdx` or `content/blog/es/<slug>.mdx`, with the English post's slug, served at `/nl/blog/<slug>`. Its frontmatter holds only `title`, `description`, `seoTitle` and `cardTitle`; the dates, authors, categories and cover come from the English post. Keep the same sections and components, and translate the text in their props, but leave `AppMock` and `Terminal` in English, as the app shows them. A post with no translation shows in English on a Dutch page. A change to the English post needs the same change in each translation. See `agents/adr/0004-translate-the-blog.md`.

## Translating the site

The marketing pages and the blog are also served in Dutch, at `/nl/...`, and Spanish, at
`/es/...`. English keeps its URLs. The rules are in `src/site-language.ts`, and the
reasons in `agents/adr/0002-translate-the-site-through-poeditor.md` and
`agents/adr/0004-translate-the-blog.md`. Blog posts are translated as MDX files, not
messages: see "Writing a blog post" above.

- **A string:** add a key to `messages/en.json` and call it in a component:
  `m.home_hero_title()` from `#/paraglide/messages`. Name the key by page or part and
  purpose, never by its English text. Translations come from POEditor; don't edit
  `messages/nl.json` or `messages/es.json` by hand. A missing translation shows the English text.
- **Placeholders and markup:** `{license}` in a message is filled in by the call,
  `m.install_band_lead({ license: site.license })`. A link or bold text inside a sentence is
  a tag, `See <link>privacy</link>.`, which `rich()` from `#/rich` turns into the element,
  so a translator can move it. A translation must keep every placeholder and tag.
- **Outside a component:** a list or data file at module level holds the message function
  (`m.nav_features`), not its text, and calls it when the page renders. A call at module
  level runs once, in English.
- **Head and cards:** a translated page's tab title, description and header come from
  `localPage()` in `src/page-text.ts`. Each translated page gets a preview card per
  language, at `/og/<language>/<page>.png`.
- **Stays English:** app mockups and the UI names the app shows (Settings › General),
  install commands, release notes, and the files machines read (`llms.txt`, the Markdown
  copies).
- **The check:** `src/messages.test.ts` fails on a key English lacks, a key no code uses,
  and a translation that drops a placeholder or tag.
- **Generated code:** Vite compiles the message files into `src/paraglide/` (ignored by
  git). `pnpm i18n` does the same without Vite; `pnpm typecheck` runs it first.
- **Links:** a router link on a Dutch page stays in Dutch (and Spanish in Spanish), except to the docs
  and the changelog, which are English only.
- **A new translated page:** add its path to `translatedPaths` in `src/site-language.ts`.
- **Going live:** a language's pages carry `noindex` and stay out of the sitemap and the
  switcher until its code is in `liveLanguages`.

## The contact form

`/contact` asks one question at a time. The first answer, the topic, decides the
questions after it and where the message goes (`topics` in `src/contact.ts`):

| Topic                                                             | Where it goes                                                                                                                                                                                               |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Get help with Arakun                                              | An email ticket in PostHog Support. Support emails the visitor from `support@arakun.ai`, and their reply joins the ticket. The message is a note on the ticket, which only the team sees.                   |
| Report a bug, Suggest a feature                                   | An issue in the Arakun team in Linear, with the message as a customer request, as the app's feedback does. Linear copies the issue to GitHub, so it holds the message without links, emails, keys or paths. |
| Sales and partnerships, Privacy and your data, Write to a founder | An email to `sales@`, `privacy@`, `karlo@` or `rik@arakun.ai`, through Cloudflare Email Service. Replying to it writes to the visitor.                                                                      |

- The server picks the place from the topic; a visitor never names an address. The
  `CONTACT_EMAIL` binding in `cloudflare.config.ts` sends only from `contact@arakun.ai` and only
  to those four inboxes. `src/contact.test.ts` fails when the binding and the topics
  disagree.
- Each visitor can send three messages a minute (`CONTACT_LIMIT`). Keys and tokens are
  taken out of every message before it leaves the Worker.
- Set it up once:
  1. Let the Worker send email as arakun.ai: Email Service in the Cloudflare dashboard (`cf` has
     no command for it yet; `npx wrangler email sending enable arakun.ai` does the same). It adds DNS records next to Email
     Routing. Until then, emails fail and the form shows the address to write to.
  2. `pnpm exec cf workers secrets update LINEAR_API_KEY --worker arakun-website`: a personal API key of a Linear member who can
     create issues and customers in the Arakun team, like the app's cloud Worker has.
  3. `pnpm exec cf workers secrets update POSTHOG_SUPPORT_KEY --worker arakun-website`: a PostHog personal API key with the
     `ticket:write` scope, limited to the project in `POSTHOG_PROJECT_ID`. Support needs
     `support@arakun.ai` as its default email channel, with a verified domain.
- In `pnpm dev`, nothing reaches an inbox: help and bug topics log the ticket or issue
  they would open, and the email shows in Local Explorer
  (http://localhost:3000/cdn-cgi/local/explorer) instead of being sent.
- A preview Worker has none of this, so its form shows the address to write to.

## The changelog syncs from GitHub

The Changelog page reads the releases of github.com/ArakunAI/arakun. Publish a
release there and it shows on the site within ten minutes. No deploy is needed.

- `src/releases.ts` asks GitHub, at most once every ten minutes, and remembers
  the answer. If GitHub cannot be reached it serves the last answer it has, and
  after that the releases in `src/release-notes.ts`.
- The page shows the notes written on the GitHub release. Drafts are never shown;
  pre-releases get a "Pre-release" label.
- GitHub's generated notes are a list of pull requests, written for developers. So
  the version bump pull request in ArakunAI/arakun adds `release-notes/<version>.md`,
  an entry for people who use the app, and the release workflow puts it at the top of
  the release's notes. `src/release-entry.ts` reads it from there:

  ```md
  ## Smoother drawing and a session tree

  - **Sessions:** Every session is in a tree in the sidebar.
  - **Fixes:** A long subagent list scrolls.
  ```

  The page shows the entry instead of the notes. A release without one, or one that
  doesn't follow this shape, shows its GitHub notes.
- `src/release-notes.ts` holds hand-written entries per tag, and they win. Correct a
  published entry there, or by editing the notes of its release on GitHub.
- Optional: `pnpm exec cf workers secrets update GITHUB_TOKEN --worker arakun-website` raises GitHub's limit from 60 to
  5000 requests an hour. A token with no scopes is enough for a public repository.
- The shared cache only works on a custom domain. On a `workers.dev` address each
  Worker instance remembers the answer by itself, which still keeps requests low.

## Analytics

PostHog counts visits and reports errors, through
[posthog-tanstack-start](https://github.com/rivi-software/tools/tree/main/packages/posthog-tanstack-start#readme).

- The browser loads PostHog only after a visitor accepts the cookie banner
  (`src/analytics.ts`, `src/components/ConsentBanner.tsx`). "Cookies" in the
  footer changes the answer. Without consent nothing is stored or sent.
- The Worker reports what server functions throw (`src/start.ts`). It sets no cookie.
- Browser events and the Worker's `download started` carry `site_language`, the
  language of the page (`en`, `nl` or `es`).
- `POSTHOG_PROJECT_TOKEN` and `POSTHOG_HOST` in `cloudflare.config.ts` configure both
  sides. The token is public, since browsers send it. Empty turns PostHog off and
  hides the banner. To try it locally, put a token in `.dev.vars`.
- Events go through PostHog's managed proxy at `events.arakun.dev`, a CNAME to
  PostHog, so ad blockers that drop `*.posthog.com` let them through.
- The project is on PostHog's US Cloud. The comment in `cloudflare.config.ts` says why,
  and how the DPA with PostHog covers EU visitors.

## On a new release

Publish the release on GitHub. Within ten minutes the version on the home page and
in the footer, and every download button, follow it. No deploy is needed.

- They use the newest release that is not a pre-release and has a file for each
  platform: `*-linux-x86_64.tar.gz`, `*-linux-arm64.tar.gz`, `*-windows-x86_64.zip` and
  `*-macos-arm64.dmg` (or `.tar.gz`). A release still uploading its files waits
  until they are all there. If the names change, change `ARCHIVES` in
  `src/releases.ts`.
- If GitHub cannot be reached, they use `version` and `site.downloads` in
  `src/site.ts`. Change `version` and `released` there now and then.
- The docs show `version` from `variables` in `docs/docs.json`. It must equal
  `version` in `src/site.ts`, or the build fails, so bump both with each release.

## Deploys

Every push to `main` deploys to https://arakun.ai, once CI's checks pass (the
"Deploy to arakun.ai" job in `.depot/workflows/ci.yml`). Pull requests never deploy
there; they get a preview (see "Previews" below).

CI, Prose, zizmor, the pull request title check and the CLA check run on
[Depot CI](https://depot.dev/docs/ci/overview), from `.depot/workflows/`. Their checks
show under "Depot" on a pull request, and their runs are in the Depot dashboard, or
`depot ci status <run-id>` and `depot ci logs <run-id>`. The rest stays on GitHub
Actions in `.github/workflows/`: Reviewers needs the `check_run` trigger, which Depot
lacks, Human approval and the workflows that start them go with it, CodeQL uploads to
GitHub's code scanning, and the preview build and deploy hand the build over through
GitHub's artifacts.

GitHub blocks the `pull_request_target` event in public repositories, so no workflow
there uses it. A workflow that needs a write token or a secret when a pull request
changes runs on `workflow_run` instead, after a workflow that is only a trigger:
"Pull request updated", "Pull request ready", "Pull request closed" or "Review
submitted". The trigger runs the pull request's copy of its file, so the workflow it
starts takes nothing from it and asks GitHub's API.

- `cloudflare.config.ts` attaches arakun.ai, www.arakun.ai, arakun.dev, www.arakun.dev and
  docs.arakun.dev to the Worker as custom domains. A deploy without one of them detaches
  it, so keep them all. The `workers.dev` address is off.
- The site lives on arakun.ai. Every other name gets a 301 to the same path there
  (a 308 for a POST), so old links and `curl -fsSL https://arakun.dev/install | sh` keep
  working (`src/start.ts`). Email is on arakun.ai as well, and mail to the old
  arakun.dev addresses still arrives. `events.arakun.dev` and the app's subdomains stay
  on arakun.dev.
- Deploys queue and run one at a time. When a deploy's turn comes and `main` has
  moved on, it skips, and the newer commit's run deploys.
- After a change to the Worker in the Cloudflare dashboard (a secret, a setting, a
  rollback), the next `cf deploy` compares `cloudflare.config.ts` with the Worker and
  stops on a difference: "Aborting the upload operation because of conflicts". It counts
  the order of the domains and a sampling rate the file leaves out, so the file lists
  both as Cloudflare returns them (`pnpm exec cf workers get arakun-website`). When it
  stops, make the file match what should be live and push; don't add `--force`, which
  overwrites the dashboard's change unseen.
- The secrets live in the `production` environment of the GitHub repository:
  - `CLOUDFLARE_API_TOKEN`, an environment secret: a Cloudflare API token with
    "Edit Cloudflare Workers" on the account and the zones that hold arakun.ai and arakun.dev.
  - `CLOUDFLARE_ACCOUNT_ID`, an environment variable: the ID of that account.
  - `DEMO_TOKEN`, an environment secret: opens the Demo Day talk on arakun-live.
  - `DEPOT_TOKEN`, an environment secret: a Depot organization token, for the sync below.
- Limit the environment to `main` (Settings > Environments > production >
  Deployment branches), so no other branch can read the token.
- The deploy runs on Depot CI, which keeps its own copy. After changing a value on
  GitHub, run "Sync Depot CI secrets" in the Actions tab
  (`.github/workflows/depot-sync.yml`). Depot doesn't enforce GitHub's environment
  rules, so the sync scopes each value to this repository, `main` and `production`.
  A new secret goes in that workflow's lists too.
- To roll back, first cancel any "Deploy to arakun.ai" job that is queued or running
  in the Depot dashboard (`depot ci cancel`), or it deploys `main` again after you. Then pick an older version under Workers >
  arakun-website > Deployments in the Cloudflare dashboard, or deploy it with
  `pnpm exec cf workers deployments create --worker arakun-website`. Then revert the commit on
  `main`, or the next push deploys it again.

IndexNow: after each production deploy, CI announces the sitemap's pages to Bing and the other
engines that take part, with no webmaster account (`tools/indexnow.ts`; a failure there doesn't
fail the deploy). The key is public and served at `/<key>.txt` (`src/indexnow.ts`). By hand,
`node tools/indexnow.ts --dry-run` prints what it would send; without `--dry-run` it sends the
live site's pages.

## Previews

Every pull request gets a preview of the site at
`https://arakun-website-pr-<number>.<account>.workers.dev`. A comment on the pull
request gives the address. Each push updates the preview, and closing the pull request
removes it (`.github/workflows/preview.yml`).

- A pull request from the team, or from Dependabot, deploys once its build passes
  (the "Preview build" workflow, `.github/workflows/preview-build.yml`). One from
  anyone else deploys once a maintainer approves the pull request, the same approval the
  "Human approval" status waits for, and again after each new push and approval. A
  push removes the preview until a maintainer approves the new commit. Read the diff
  first: the preview serves that code from our Cloudflare account.
- Each build is kept for 30 days. If an approval comes later, the comment links to
  the build's run; re-running it deploys the preview.
- Closing a pull request starts the "Pull request closed" workflow
  (`.github/workflows/pull-request-closed.yml`), which is only a trigger. The Preview
  workflow then removes the preview of every closed pull request. It does the same once
  a day and when you run it by hand (Actions, Preview, "Run workflow"), so a preview
  that a failed run left behind is removed too.
- A preview is a Worker of its own, `arakun-website-pr-<number>`, with no route and no
  custom domain. It can't change arakun.ai.
- Analytics are off in a preview, and it has no `GITHUB_TOKEN`, so it asks GitHub for
  the releases without one. If GitHub refuses, it serves the last answer it has, as
  arakun.ai does, and before it has one, the releases in `src/release-notes.ts`.
- The preview build runs without a secret and keeps the build. The Preview
  workflow runs from `main` and only uploads that build. It never runs code from the
  pull request, and it writes the Build Output config itself. Keep it that way: a change
  to `preview.yml` takes effect once it is on `main`.
- The workflow uses the `production` environment, with its `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID`. It runs from `main`, which the environment allows. Its
  deploys show under "production" in GitHub's list of deployments.
- The account needs a workers.dev subdomain (Workers & Pages in the Cloudflare
  dashboard).
- The team is the `TEAM` list in `preview.yml`. Keep it in step with the other
  workflows.

## Contributing

Issues and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) says how to
set up, which checks CI runs and how to write a pull request title. Coding agents
follow [AGENTS.md](AGENTS.md). Report security problems privately, as
[SECURITY.md](SECURITY.md) says. Everyone here follows the
[Code of Conduct](CODE_OF_CONDUCT.md).

## License

The website is licensed under the [GNU Affero General Public License v3.0](LICENSE),
like the app. Commercial licenses are available from the copyright holder; see
[NOTICE](NOTICE). Contributors sign the [CLA](CLA.md).
