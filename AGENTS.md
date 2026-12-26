# Instructions for coding agents

These rules come from [CONTRIBUTING.md](CONTRIBUTING.md). If the two disagree,
CONTRIBUTING.md is right; update this file to match.

This repository is the website at arakun.ai: TanStack Start on Cloudflare Workers,
managed with pnpm. The app is a separate repository, ArakunAI/arakun. The README says
where each part of the site lives.

## Setting up

Node 24.22 or newer (the `cf` CLI needs it) and pnpm (the version in `packageManager` in
`package.json`):

```sh
pnpm install
pnpm dev          # http://localhost:3000
```

## Commits and pull requests

Every commit message and pull request title follows
[Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <what the commit does>

<why, if it is not obvious>
```

- **type:** `feat`, `fix`, `docs`, `refactor` (no change in behavior), `perf`, `test`,
  `build` (dependencies, Vite, cf), `ci`, `chore` or `revert`
  (`revert: <the title of the change you undo>`). Pick the one that matches the
  effect for the visitor: a bug fix that needs a refactor is still `fix`.
- **scope** (optional): the page or folder it touches, such as `home`, `features`,
  `download`, `changelog`, `docs`, `ui` or `theme`. Leave it out if the change spans
  many parts.
- **description:** imperative, lower case, no period at the end, under about 70
  characters. `fix(changelog): show pre-releases after stable ones`, not
  `Fixed changelog bug.`
- **Breaking changes** (a URL that no longer works): `!` after the type or scope, and a
  `BREAKING CHANGE:` line in the body that says what replaces it.
- Pull requests are squashed, so the title becomes the commit on `main`. CI fails the
  pull request if the title breaks these rules; check one with
  `tools/conventional-commits.sh title "<title>"`.
- One logical change per commit, and one fix or feature per pull request. Put unrelated
  cleanups in their own commit or pull request.
- Fill in `.github/pull_request_template.md`. Under "How did you test this?", list the
  commands you actually ran. Leave a checklist item unchecked if you did not run it.
- Link the Linear issue with a line of its own under "Problem". Linear then shows the
  pull request on the issue and moves its state. An id or URL without `Closes` or `Refs`
  before it links nothing, and the issue stays open after the merge.
  - The pull request finishes the issue: `Closes WEBSITE-<n>`, and end the branch name
    with the id (`fix/menu-focus-website-<n>`). Several: `Closes WEBSITE-<n>, WEBSITE-<n>`.
  - It does part of the work: `Refs WEBSITE-<n>`, and keep the id out of the branch name.
    Linear reads an id there as `Closes`, whatever the text says.
- A visible change needs before and after screenshots in both themes. GitHub has no API
  to attach an image, so upload them with `tools/pr-assets.sh <file>...` and paste the
  Markdown it prints. Name each file; don't use a glob. The images are public: no real
  accounts, tokens, email addresses or home-directory paths in them.
- Don't open draft pull requests. Open a pull request only when the user asks for one or
  approves it: run the checks below, push the branch, then ask. Once they say yes, open
  it ready for review with `gh pr create --body-file -` and wait for CI to pass. Opening
  it starts the review by cubic, the review bot; a workflow then asks a maintainer to
  review unless cubic approved. Merging is a person's job, not yours.
- Answer every cubic comment: fix it and push, or reply with the reason. Never resolve
  its threads yourself; that dismisses its approval. cubic may push its own fixes to
  your branch, so pull before you push.

## Work modes

Each kind of task has a skill in `.claude/skills` with the steps for it on this site;
pick the one that fits before you start, and follow it together with the rules here. In
Claude Code a hook picks it for you from each message (`.claude/hooks/route-mode.sh`,
rules in `routes.tsv`); other agents find the same skills in `.agents/skills`. A message
that starts with `mode: <name>` forces a mode, and `mode: none` turns routing off. After
changing the rules or adding a skill, run `.claude/hooks/route-mode.test.sh`.

| The task                                                                  | Mode                     |
| ------------------------------------------------------------------------- | ------------------------ |
| From issue to pull request, asking only before opening it                 | `lfg`                    |
| A docs page, or the docs after an app change                              | `docs-page`, `docs-sync` |
| A blog post                                                               | `blog-post`              |
| A new page, its head, card and sitemap entry                              | `new-page`               |
| A new app release on the site                                             | `site-release`           |
| Server functions, the contact form, bindings, secrets, redirects          | `worker`                 |
| A pull request's preview deploy                                           | `preview`                |
| Design a page or section before building it                               | `design-ui`              |
| A new token or shared component                                           | `design-system`          |
| Look over a change in both themes and on narrow screens                   | `design-review`          |
| The words on the site                                                     | `site-copy`              |
| Cut filler from code and text before it ships (before every pull request) | `anti-slop`              |
| Speed, Core Web Vitals, bundle size                                       | `web-perf`               |
| New logic, or a bug fix, test first                                       | `tdd`                    |
| Something broken: find the cause before the fix                           | `debug`                  |
| Large or unclear work: design and plan first                              | `plan`                   |
| A throwaway experiment                                                    | `spike`                  |
| A question about the site, no change                                      | `explore`                |
| New structure, same behavior                                              | `refactor`               |
| Review a diff or a pull request                                           | `review`                 |
| Review comments to answer                                                 | `pr-feedback`            |
| A failed check or deploy                                                  | `ci-red`                 |
| Add or update a package                                                   | `deps`                   |
| Stop before the work is done                                              | `handoff`                |
| Sort and label the Website issues                                         | `triage`                 |

`sh .claude/skills/lfg/checks.sh` prints the checks below that apply to what your branch
changed (`--run` runs them).

## Before you commit

Run what CI runs, and fix every error:

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm check       # lint and format; `pnpm fix` fixes most findings
pnpm test        # unit tests (src/*.test.ts)
pnpm build
pnpm exec cf deploy --prebuilt --dry-run
# live/ changed: arakun-live is a project of its own
pnpm --dir live install --frozen-lockfile
(cd live && pnpm exec cf deploy --dry-run && pnpm exec cf deploy --dry-run --mode production)
# .github/ or .depot/ changed: pin actions by SHA, see "Checks" in CONTRIBUTING.md
zizmor .github .depot/workflows/*.yml
# docs, blog or Markdown changed: spelling, see "Checks" in CONTRIBUTING.md
vale sync && PATH="$PWD/node_modules/.bin:$PATH" vale docs content *.md
```

Then run `qlty check` (see "Qlty" in CONTRIBUTING.md): it runs most of the linters in
one command, and also scans for secrets, vulnerable dependencies and shell script bugs.
If `qlty` isn't on your PATH, look in `~/.qlty/bin/`. Fix what it finds; Qlty Cloud runs
the same check on every pull request. If you update Vale, change its version in
`.qlty/qlty.toml` too.

A word Vale doesn't know, such as a product name, goes in
`.vale/styles/config/vocabularies/Arakun/accept.txt`. Don't turn a rule off to pass.

If you add or update a dependency, commit `pnpm-lock.yaml` too. Keep dependencies few;
they must run on Cloudflare Workers, and GPL, LGPL and AGPL packages can't be used.
`lefthook install` runs the typecheck, the lint and the commit message check as Git
hooks.

## Code

- The version, release date, license and every download and GitHub link come from
  `src/site.ts`. Never write a version or a URL into a page.
- Styles use the CSS variables in `src/styles.css` (colors, fonts, text sizes, radii),
  never hand-written values. Check both themes: dark is the default, light is
  `data-theme="light"` on `<html>`.
- Docs pages are Mintlify-format MDX in `docs/`, rendered by this site at `/docs`, and
  follow the README of ArakunAI/arakun. Keep them in step when the app changes. Write
  `{{version}}` and the like for facts from `variables` in `docs/docs.json`; they must
  match `src/site.ts`. "Writing docs" in the README lists the components; the build
  fails on any other. Run `npx mint validate` and `npx mint broken-links` in `docs/`.
- Comments say why, not what. Comments and text on the site use plain, short sentences.
- Never commit a token. `GITHUB_TOKEN` is a Worker secret
  (`pnpm exec cf workers secrets update`), and `.dev.vars` is ignored by git.
- Cloudflare commands use the `cf` CLI, not Wrangler. The Workers are configured in
  `cloudflare.config.ts` (the site) and `live/cloudflare.config.ts` (arakun-live).

## Issues and decisions

Issues live in Linear, in the Website team (`WEBSITE`), not in GitHub Issues. Pull
requests stay on GitHub. The app's issues go in the Arakun team.

Domain terms are in `GLOSSARY.md` at the root, and decisions are ADRs in `agents/adr/`.
Neither goes in `docs/`: the site publishes that folder.
