---
name: review
description: Use when reviewing a diff, a branch or someone's pull request on arakun.dev, or checking your own work before opening a draft.
---

# review: read it as the reviewer will

Find what is wrong, most harmful first, each with its line and the case that breaks it.

```sh
gh pr diff <number>
gh pr view <number> --json title,body,files
git diff origin/main...HEAD             # your own branch
```

## Look for, in order

1. **Broken for visitors.** A page that errors, a dead link, a wrong download, a layout
   that breaks in one theme or on a narrow screen, content hidden from no-JS readers or
   the Markdown copy.
2. **Security and privacy.** A secret or token in code; a server function that trusts
   its input; an email or path that leaks into an issue or log; tracking before consent;
   a preview workflow that runs pull request code (`preview.yml` must not).
3. **The site's rules (AGENTS.md):** versions and URLs from `src/site.ts`; styles from
   CSS variables; docs components only from the allowed list, `docs.json` updated, the
   variables matching; `pnpm-lock.yaml` with a dependency change; `worker-configuration.d.ts`
   with a `wrangler.jsonc` change; comments that say why.
4. **The Worker.** Node-only APIs; a missing rate limit on a new endpoint; a binding or
   secret not documented in the README.
5. **The pull request.** Conventional title; the template filled in; screenshots in both
   themes for a visible change; only what was run is ticked.
6. **Slop.** The `anti-slop` pass: filler in prose, comments that repeat the code,
   abstractions with one user.

## Report

Most severe first: `file:line`, what is wrong, how it breaks, the fix in a sentence.
Post on someone's pull request only when the user asks (`gh pr review --comment`);
never approve: that is a person's job.
