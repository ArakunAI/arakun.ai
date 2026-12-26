# Contributing to the Arakun website

Thanks for helping out. Issues, ideas and pull requests are all welcome.

This repository is the website at [arakun.ai](https://arakun.ai). The app itself
lives in [ArakunAI/arakun](https://github.com/ArakunAI/arakun), and has its own
[contributing guide](https://github.com/ArakunAI/arakun/blob/main/CONTRIBUTING.md).

## Ways to help

- **Report a problem with the site** with the
  [bug report form](https://github.com/ArakunAI/arakun.dev/issues/new/choose): a broken
  link, a page that looks wrong, text that is out of date. The page's address, your
  browser and a screenshot help most.
- **Suggest a change** with the feature request form. Say what a visitor can't find or
  do today, not only the fix you have in mind.
- **Fix the docs.** The docs pages come from the app's README. If a page says something
  the app no longer does, fix it here, or in the app's README if that is wrong too.
- **Send a pull request.** For anything bigger than a small fix, open an issue first so
  we can agree on the approach before you spend time on it.

**A bug in the app**, not the site? Report it in
[ArakunAI/arakun](https://github.com/ArakunAI/arakun/issues/new/choose).

**Security problems:** do not open a public issue. Follow [SECURITY.md](SECURITY.md).

## Contributor License Agreement

First-time contributors are asked to sign our [CLA](CLA.md). That includes anyone
named in a `Co-authored-by` line, except coding agents such as Claude Code. A bot
comments on your first pull request, and signing is a reply with only this
sentence:

```
I have read the CLA Document and I hereby sign the CLA
```

In short: **you keep the copyright to your work** and grant the maintainer the
right to distribute it under other terms too. The site's code stays AGPL-3.0, as
the app's does. Unsigned pull requests can't be merged.

## Setting up

You need [Node](https://nodejs.org/) 24.22 or newer and [pnpm](https://pnpm.io/). The
pnpm version is pinned in `packageManager` in `package.json`; `corepack enable` picks
it up. Node 25 and newer no longer include Corepack, so install it first with
`npm install -g corepack`.

```sh
pnpm install
pnpm dev          # http://localhost:3000, in the Workers runtime
```

The [README](README.md) says where each part of the site lives.

## Checks

CI runs these on every pull request. Run them before you push:

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm check       # lint and format; `pnpm fix` fixes most findings
pnpm test        # unit tests (src/*.test.ts)
pnpm build
pnpm exec cf deploy --prebuilt --dry-run   # checks the build; uploads nothing

# live/ changed: arakun-live is a project of its own
pnpm --dir live install --frozen-lockfile
(cd live && pnpm exec cf deploy --dry-run && pnpm exec cf deploy --dry-run --mode production)

# .github/ or .depot/ changed (brew install zizmor, or pipx install zizmor)
zizmor .github .depot/workflows/*.yml

# Docs, blog or Markdown changed (brew install vale)
vale sync        # once, downloads the styles
vale docs content *.md
```

Once the pull request builds, a comment on it links to a preview of the site with your
change. If you are not on the team, the preview comes once a maintainer approves the pull request
(Dependabot's pull requests are previewed at once).

The Worker's settings and bindings are in `cloudflare.config.ts`. `pnpm typecheck`
generates the Worker's types from it into `.cloudflare/types/`, which git ignores.

Some notes:

- `--frozen-lockfile` fails if `pnpm-lock.yaml` would change. If you add or update a
  dependency, commit the new lockfile in the same pull request.
- Vale checks the spelling and style of the prose, with the rules in `.vale.ini`. It
  reads MDX through mdx2vast, which `pnpm install` puts in `node_modules/.bin`; run
  it with `PATH="$PWD/node_modules/.bin:$PATH" vale ...` if Vale can't find it. A
  word it doesn't know, such as a product name, goes in
  `.vale/styles/config/vocabularies/Arakun/accept.txt`. Only errors fail CI.
- CI doesn't check links. To check them yourself, run lychee (`brew install lychee`)
  with the settings in `lychee.toml`: `lychee --root-dir docs docs '*.md' '.github/**/*.md'`
  for the docs and `lychee --base-url https://arakun.ai content` for the blog.
- `zizmor .github .depot/workflows/*.yml` checks the workflows for security problems. Pin every action to a
  full commit SHA with its version as a comment (`uses: owner/action@<sha> # v1.2.3`);
  Dependabot updates both. Give `actions/checkout` `persist-credentials: false` unless
  the job pushes, and a job only the `permissions:` it uses. If a finding is safe
  where it is, add `# zizmor: ignore[<rule>]` to the line it points at and say why.

### Qlty

[Qlty](https://docs.qlty.sh/cli/quickstart) runs most of the linters above in one
command, and a few more: actionlint and zizmor on the workflows, Vale, ShellCheck,
TruffleHog for secrets and OSV-Scanner for dependencies with known vulnerabilities. It
installs each tool at the version in [`.qlty/qlty.toml`](.qlty/qlty.toml). Qlty Cloud
runs the same check on every pull request and reports it as `qlty check`. Biome isn't
in it, so run `pnpm check` as well.

```sh
curl https://qlty.sh | bash   # once
qlty check                    # the files you changed
qlty check --all              # every file
```

Keep Vale in `.qlty/qlty.toml` at the version in `.depot/workflows/prose.yml`.

### Git hooks

[`lefthook.yml`](lefthook.yml) runs the typecheck and the lint on commit, and checks
the commit message. Install [lefthook](https://lefthook.dev/install/) (for example
`brew install lefthook` or `npm install -g lefthook`), then turn the hooks on in your
checkout:

```sh
lefthook install
```

Skip the hooks for one command with `LEFTHOOK=0 git commit ...`. Put your own changes
in `lefthook-local.yml`, which git ignores. Turn the hooks off with `lefthook uninstall`.

## Writing code

- **Facts in one place.** The version, release date, license and every download and
  GitHub link are in `src/site.ts`. Use them from there; don't write a version or a URL
  into a page.
- **Use the design tokens.** Colors, fonts, sizes and radii are CSS variables in
  `src/styles.css`, from the Brandbook. Use the variable, not a hand-written value.
  Check every change in both themes: dark is the default, and light is
  `data-theme="light"` on `<html>`.
- **Comments** say why, not what. Write plain, short sentences, as in the existing code
  and docs. The same goes for text on the site.
- **New dependencies:** keep them few. The site runs on Cloudflare Workers, so a package
  must work there, and everything it ships adds to the bundle. Say in the pull request
  why it is needed. Its license must allow use in AGPL-3.0 code that is also offered
  under other terms: no GPL, LGPL or AGPL packages.
- **Docs pages.** If the app's behavior changed, check the README of
  [ArakunAI/arakun](https://github.com/ArakunAI/arakun) and keep the pages in
  `docs/` in step with it. The README says how to write one.
- **Add a screenshot** to the pull request for any visible change, before and after,
  in both themes. Drag it into the description. With write access to
  [ArakunAI/pr-assets](https://github.com/ArakunAI/pr-assets), `tools/pr-assets.sh
  <file>...` uploads it there instead and prints the Markdown to paste; agents do
  this, since GitHub has no API to upload images. That repository is public: no
  real accounts, tokens, email addresses or home-directory paths in the picture.

## Pull requests

- **One fix or feature per pull request.** Split unrelated cleanups into their own.
- **Fill in the template:** what changed and why, the issue it fixes, and how you
  checked it (the commands you ran and what you tried by hand).
- **Link the issue** on a line of its own under "Problem": `Closes #<n>` for a GitHub
  issue, `Closes WEBSITE-<n>` for one in Linear, where the team keeps its issues. Write
  `Refs` instead of `Closes` when the pull request does only part of the work, and then
  keep a Linear id out of the branch name: Linear reads it there as `Closes`.
- **Commit messages** follow [Conventional Commits](https://www.conventionalcommits.org/):

  ```
  <type>(<scope>): <what the commit does>

  <why, if it is not obvious>
  ```

  - **type:** `feat` (a new page or feature), `fix` (a bug fix), `docs`, `refactor`
    (no change in behavior), `perf`, `test`, `build` (dependencies, Vite, cf),
    `ci`, `chore` or `revert` (`revert: <the title of the change you undo>`).
  - **scope** (optional): the part of the site it touches, usually a page or folder:
    `home`, `features`, `download`, `changelog`, `docs`, `ui`, `theme`...
  - **description:** imperative and lower case, with no period at the end, for example
    `fix(changelog): show pre-releases after stable ones` or
    `feat(download): add the macOS archive`.
  - **Breaking changes** (a URL that no longer works): add `!` after the type or scope,
    and a `BREAKING CHANGE:` line in the body that says what replaces it.

  Give the pull request title the same format. Pull requests are squashed, so the title
  becomes the commit message on `main`. The **Pull request title** check fails on a title
  that does not follow it; edit the title and the check runs again by itself. Check one
  with `tools/conventional-commits.sh title "<title>"`.

  Commits inside the pull request are not checked, because they do not reach `main`. To
  check them as you write them, turn on the [Git hooks](#git-hooks).
- **Open it once the checks pass locally**, ready for review. A coding agent doesn't
  open drafts, and opens a pull request only when the user asks for one or approves it.
  Nobody is asked to review a draft, and cubic (the review bot) skips it. Opening a pull
  request, or marking a draft ready with `gh pr ready`, starts cubic's review. When it
  finishes, a maintainer is asked to review unless cubic approved and every review
  thread is resolved. cubic approves only a pull request with no open finding that
  touches none of the paths its settings keep for a person. A pull request from outside
  the team always needs a maintainer's approval: a workflow dismisses cubic's, and the **Human
  approval** status waits for a person.
- **Answer every cubic comment.** Fix it and push, or reply with the reason you won't.
  cubic reviews each push and resolves the comments it sees fixed. Don't resolve its
  comments yourself: if you do, a workflow dismisses its approval and asks a person.
  cubic can also fix its own comments and push the fix to your branch, so pull before
  you push. To have it review again, comment `@cubic-dev-ai review`. Its review
  settings are in the cubic dashboard, not in this repository.
- **Keep the branch up to date** with `main`, and make sure CI passes before you ask for
  a review. If a check fails and you think it is not your change, say so in the pull
  request.
- **Coding agents are welcome.** You are still responsible for the change: read the
  diff, run the checks, and make sure you can explain it. [AGENTS.md](AGENTS.md) gives
  agents the rules from this guide (`CLAUDE.md` loads it for Claude Code), and its
  [Work modes](AGENTS.md#work-modes) give them a skill for each kind of task. If you change
  a rule here, change it there too.

## License

By contributing you agree that your contribution is released under the
[GNU Affero General Public License v3.0](LICENSE), in addition to the grants in
the [CLA](CLA.md).
