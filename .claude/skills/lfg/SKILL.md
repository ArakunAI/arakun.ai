---
name: lfg
description: Use when the user wants a site task taken all the way, from issue to a pull request, without check-ins ("lfg", "end to end", "just do it", "ship it").
---

# lfg: issue to pull request

Go the whole way without asking for a go-ahead at each step. Stop only for what
AGENTS.md reserves for a person: opening the pull request, merging, a GPL, LGPL or AGPL
package, a secret or a setting only someone with the Cloudflare or GitHub account can
change, and a choice only the user can make (then ask one question, with your pick).

## Steps

1. **Issue.** Linear, the **Website** team (`WEBSITE`), not GitHub Issues:
   `list_issues` with `team: "Website"` and a `query`, else `save_issue` with a type
   label (Bug, Feature or Improvement), priority (never 0), estimate,
   `assignee: "me"`, `state: "In Progress"`. Done when the issue is yours and In Progress.

2. **Branch from `origin/main`:**

   ```sh
   git fetch origin main
   git log --oneline origin/main..HEAD     # someone's work? don't build on it
   git switch -c <type>/<topic>-website-<n> origin/main
   pnpm install --frozen-lockfile
   ```

   Leave `-website-<n>` off when the pull request will do only part of the issue: with
   the id in the branch name, the merge closes the issue.

3. **Do the work in the mode that fits**, and invoke its skill: `docs-page` or
   `docs-sync` for the docs, `blog-post`, `new-page`, `site-release`, `worker` for the
   server side, `design-ui` / `design-system` for a new look, `site-copy` for words,
   `debug`, `tdd`, `refactor`, `deps`, `web-perf`. lfg resumes at step 4 when that mode
   is done.

4. **Checks** for what changed, fixing every error:

   ```sh
   sh .claude/skills/lfg/checks.sh --run
   ```

   Done when it ends without `FAILED`. It also prints notes (screenshots, Vale, the
   lockfile) that a script can't do for you; do them.

5. **Anti-slop pass** on the diff (the `anti-slop` skill):
   `sh .claude/skills/anti-slop/slop-check.sh`, then read the diff for what it can't see.

6. **Commit** one logical change per commit, Conventional Commits, with the scope of the
   page or folder (`home`, `docs`, `blog`, `changelog`, `ui`...).

7. **Push and ask.** Never open a draft, and never open the pull request before the
   user asks for it or approves it. If the user already asked for one in this task,
   skip the question.

   ```sh
   tools/conventional-commits.sh title "<type>(<scope>): <description>"
   git push -u origin HEAD
   ```

   Tell the user what the branch does, what you checked, and the title you would use,
   then ask whether to open the pull request. Stop until they answer.

8. **Open the pull request**, ready for review, once the user says yes:

   ```sh
   gh pr create --title "<title>" --body-file - <<'BODY'
   ...the filled-in .github/pull_request_template.md...
   BODY
   ```

   The body: Problem, with `Closes WEBSITE-<n>` or `Refs WEBSITE-<n>` on a line of its
   own (AGENTS.md says which); Changes in what a visitor notices, with screenshots in
   both themes for anything visible (`tools/pr-assets.sh`); "Checked in" with the
   browsers and sizes you looked at; the Checks list with only what you ran ticked and
   what doesn't apply deleted; **Agent context** with the model and every skill that ran.
   Run it through `slop-check.sh --text -` before you send it.

   Then check that Linear linked the issue: within a minute it comments with each one.

   ```sh
   gh pr view --json comments --jq '.comments[].body | select(contains("linear-linkback"))'
   ```

   Your issue isn't in it: correct the line with `gh pr edit --body-file -`; Linear reads
   the body again after an edit.

9. **Wait for CI's checks and the preview:**

   ```sh
   gh pr checks --watch --fail-fast
   ```

   Don't wait for **Human approval**: it resolves after a person reviews. A red check:
   invoke `ci-red`, then come back. Once the preview build passes, the preview comment links to the
   preview deploy; for a visible change, look at it (the `preview` skill).

10. **Review comments.** Opening the pull request starts the bot's review. Invoke
    `pr-feedback`. Pull before you push: the bot may push fixes to your branch.

11. **Report** to the user: the pull request and preview links, what it does, what you
    could not check, and anything a person still has to do (merge, a secret, a DNS
    record). Done.

## Stop and ask only when

- A package's license is GPL, LGPL or AGPL, or it can't run on Workers.
- The change needs a secret, a binding or a Cloudflare or DNS setting you can't make.
- Two readings of the task lead to different pages, and the site doesn't settle it.
- A check keeps failing after `ci-red`'s budget.

## Running out of room

If the session must end before step 11, invoke `handoff`.
