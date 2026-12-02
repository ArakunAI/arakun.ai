# Instructions for coding agents

These rules come from [CONTRIBUTING.md](CONTRIBUTING.md). If the two disagree,
CONTRIBUTING.md is right; update this file to match.

This repository is the website at arakun.dev: TanStack Start on Cloudflare Workers,
managed with pnpm. The app is a separate repository, ArakunHQ/arakun. The README says
where each part of the site lives.

## Setting up

Node 24.15 or newer (Ultracite needs it) and pnpm (the version in `packageManager` in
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
  `build` (dependencies, Vite, Wrangler), `ci`, `chore` or `revert`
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
- A visible change needs before and after screenshots in both themes. GitHub has no API
  to attach an image, so upload them with `tools/pr-assets.sh <file>...` and paste the
  Markdown it prints. Name each file; don't use a glob. The images are public: no real
  accounts, tokens, email addresses or home-directory paths in them.
- Always open a pull request as a draft: `gh pr create --draft --body-file -`. Run the
  checks below, wait for CI to pass, then mark it ready with `gh pr ready`. Marking it
  ready starts the review by cubic, the review bot; a workflow then asks a maintainer to
  review unless cubic approved. Merging is a person's job, not yours.
- Answer every cubic comment: fix it and push, or reply with the reason. Never resolve
  its threads yourself; that dismisses its approval. cubic may push its own fixes to
  your branch, so pull before you push. If you change a rule here or in CONTRIBUTING.md,
  check the rules in `cubic.yaml` too.

## Before you commit

Run what CI runs, and fix every error:

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm check       # lint and format; `pnpm fix` fixes most findings
pnpm test        # unit tests (src/*.test.ts)
pnpm build
pnpm exec wrangler deploy --dry-run
# wrangler.jsonc changed: regenerate the Worker types and commit them
pnpm cf-typegen
# .github/ changed: pin actions by SHA, see "Checks" in CONTRIBUTING.md
zizmor .github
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
  follow the README of ArakunHQ/arakun. Keep them in step when the app changes. Write
  `{{version}}` and the like for facts from `variables` in `docs/docs.json`; they must
  match `src/site.ts`. "Writing docs" in the README lists the components; the build
  fails on any other. Run `npx mint validate` and `npx mint broken-links` in `docs/`.
- Comments say why, not what. Comments and text on the site use plain, short sentences.
- Never commit a token. `GITHUB_TOKEN` is a Wrangler secret (`wrangler secret put`),
  and `.dev.vars` is ignored by git.

## Agent skills

The engineering skills come from [SuperMatt](https://github.com/svyatov/supermatt).
`.claude/settings.json` turns the plugin on for Claude Code: accept the prompt to
install it. In Codex, run `codex plugin marketplace add svyatov/supermatt` and
`codex plugin add supermatt@supermatt`. Don't install mattpocock/skills next to it;
the names clash.

### Picking a skill

Route each task that changes code, docs or plans through the SuperMatt map before you
start: read `skills/ask-supermatt/SKILL.md` in the installed plugin (in Claude Code,
`~/.claude/plugins/cache/*/supermatt/*/`), pick the flow that fits, and name it in your
first reply. Then:

- A skill you can load yourself (`tdd`, `qa`, `code-review`, `diagnosing-bugs`,
  `prototype`, `research`, `pr`): load it and follow it.
- A skill only the user can start (`grill-with-docs`, `implement`, `to-spec`,
  `fix-findings`, `ship-pr`, `retro` and the rest): give the exact command
  (`/supermatt:implement` in Claude Code, `$implement` in Codex) and ask whether to run
  it before you work without it.
- A question, or a change of a line or two, needs no flow: carry on.

Check the map again at each phase boundary: after code, `qa` then `code-review`; for the
pull request body, `pr`; at the end of a session that went badly, `retro`.

The skills look for their settings in `docs/agents/`. In this repo they live in
`agents/`, because the site publishes `docs/`: read `docs/agents/<file>` as
`agents/<file>`, and write there too.

### Issue tracker

Issues live in Linear, in the Website team (`WEBSITE`), not in GitHub Issues. Pull
requests stay on GitHub. See `agents/issue-tracker.md`.

### Triage labels

The default five state labels (`needs-triage`, `needs-info`, `ready-for-agent`,
`ready-for-human`, `wontfix`), plus `Bug`, `Feature` and `Improvement` as categories. See
`agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the root and ADRs in `agents/adr/`, never in `docs/`. See
`agents/domain.md`.

### External peers

`auto`: `code-review` and `jury` pick a Claude or Codex peer at high effort with the
default model. See `agents/cross-model.json`.
