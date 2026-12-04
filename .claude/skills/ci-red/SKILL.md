---
name: ci-red
description: Use when a check on a site pull request has failed, the deploy to arakun.dev failed, or the user asks why CI is red.
---

# ci-red: a failed check

Read the failure before changing anything. Budget: **one** rerun for a failure that is
not the change's fault, **two** fix-and-push rounds. Past that, stop and report. A
global `recover-ci` skill does the same job; here, use this one.

## Steps

1. **Name the check** from GitHub, never a guess: `gh pr checks` (this branch's pull
   request), or `gh run list --branch main -L 10` for a deploy.
2. **Read the log** from the first error: `gh run view <run id> --log-failed | head -100`.
3. **Sort it:**

   | Check                                 | Usually                                                                                                                                     | Do                                                                                                              |
   | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
   | `Typecheck and build`, typecheck step | a type error                                                                                                                                | `pnpm typecheck` locally, fix                                                                                   |
   | `Typecheck and build`, `pnpm check`   | lint or format                                                                                                                              | `pnpm fix`, then read what is left                                                                              |
   | `Typecheck and build`, `pnpm test`    | a unit test                                                                                                                                 | `node --test src/<file>.test.ts` (`debug` if unclear)                                                           |
   | `Typecheck and build`, build          | a docs or blog content error: unknown component, page missing from `docs.json`, a variable that doesn't match `src/site.ts`, unknown author | the build's first error names it (`docs-page`, `blog-post`)                                                     |
   | `Worker types are up to date`         | `wrangler.jsonc` changed                                                                                                                    | `pnpm cf-typegen`, commit `worker-configuration.d.ts`                                                           |
   | `Vale`                                | spelling or style in docs, blog or Markdown                                                                                                 | fix the word, or add a real name to `.vale/styles/config/vocabularies/Arakun/accept.txt`; don't turn a rule off |
   | `Pull request title`                  | the title                                                                                                                                   | `tools/conventional-commits.sh title "<new title>"`, then `gh pr edit --title "<new title>"`                    |
   | `qlty check`                          | a linter, a secret, a vulnerable package                                                                                                    | `qlty check` locally                                                                                            |
   | `zizmor`                              | a workflow                                                                                                                                  | pin by SHA, narrow `permissions:`                                                                               |
   | a runner, network or registry timeout | not the change                                                                                                                              | one rerun: `gh run rerun <run id> --failed`                                                                     |
   | `Deploy to arakun.dev` on `main`      | a Cloudflare token, route or binding                                                                                                        | tell the user with the run link; a person with the account fixes it                                             |

4. **Reproduce locally** before pushing a fix: `sh .claude/skills/lfg/checks.sh --run`.
   CI uses Node 24 and the pnpm in `packageManager`; a different local version can hide
   or cause a failure.
5. **Fix, push, wait:** `gh pr checks --watch --fail-fast`. Done when it passes; a
   draft then gets `gh pr ready`.

## Out of budget

Comment on the pull request: the check, the first error, what you tried, what you think
is wrong. Tell the user. Don't mark it ready, and never skip or weaken a check.
