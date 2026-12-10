---
name: pr-feedback
description: Use when a site pull request has review comments to answer - from the review bot (cubic or CodeRabbit) or a person - or the user asks to address feedback.
---

# pr-feedback: answer every comment

Every comment gets an answer: a pushed fix, or a reply with the reason you won't.
**Never resolve the review bot's threads yourself** (AGENTS.md): the bot resolves what
it sees fixed, and an author resolving them dismisses its approval and asks a person.

cubic is the review bot that approves; CodeRabbit (`.coderabbit.yaml`) reviews too.
Both get the same treatment.

## Steps

1. **Pull first:** the bot may push its own fixes to your branch.
   `git pull --rebase`.
2. **Fetch the open threads:**

   ```sh
   gh api graphql -F n=<number> -f query='
     query($n: Int!) { repository(owner: "ArakunAI", name: "arakun.dev") {
       pullRequest(number: $n) { reviewThreads(first: 100) { nodes {
         id isResolved path line
         comments(first: 20) { nodes { author { login } body url } } } } } } }' \
     --jq '.data.repository.pullRequest.reviewThreads.nodes[] | select(.isResolved | not)'
   gh pr view <number> --comments          # the review summaries
   ```

3. **Judge each on the code.** Real → fix. Wrong or out of scope → reply with a reason
   a reviewer can check. Real but out of scope → reply, and open a Website issue in
   Linear for it. If the user said a comment is wrong, check it anyway.
4. **Fix**, one commit per comment or related group; run
   `sh .claude/skills/lfg/checks.sh --run` and `sh .claude/skills/anti-slop/slop-check.sh`;
   push.
5. **Reply** on the ones you declined; leave every bot thread open for the bot:

   ```sh
   gh api repos/ArakunAI/arakun.dev/pulls/<number>/comments/<comment id>/replies -f body='<reason>'
   ```

   A person's thread you fixed: say which commit fixed it; let them resolve it.
6. **Another review:** the bot reviews each push of a ready pull request. To ask
   cubic again: comment `@cubic-dev-ai review`; CodeRabbit: `@coderabbitai review`.

Done when every comment has a fix or a reply, and the checks pass.
