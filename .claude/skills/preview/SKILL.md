---
name: preview
description: Use when looking at a site pull request's preview deploy - to check a change live, take screenshots, or find out why there is no preview.
---

# preview: the pull request's own copy of the site

Every pull request gets a preview at
`https://arakun-website-pr-<number>.<account>.workers.dev` once its build passes (README
"Previews"); a comment on the pull request gives the address.

## Find it

```sh
gh pr view <number> --comments --json comments \
  --jq '.comments[].body | select(test("workers.dev"))' | grep -o 'https://[^ )]*workers.dev[^ )]*' | tail -1
```

No comment yet: CI hasn't passed, or the pull request is from outside the team and
waits for a maintainer's approval, or a push removed it until the next approval. The
comment links the CI run; re-running it deploys the preview again.

## What differs from arakun.ai

- No secrets: no `GITHUB_TOKEN` (GitHub may refuse, then the releases come from
  `src/release-notes.ts`), no contact sending (the form shows the address), no
  Mintlify search key.
- Analytics off.
- No custom domain: docs.arakun.dev redirects and the shared cache don't apply.

So judge layout, content and behavior there, and those features only on arakun.ai.

## Look

Open the changed pages in both themes and at 390px (`design-review`). For screenshots,
the same tools as locally; upload them with `tools/pr-assets.sh`. Never paste a
preview's content with a real visitor's data.
