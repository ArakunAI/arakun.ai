---
name: handoff
description: Use when stopping site work before it is done - end of day, out of context, blocked, or passing it on - so the next person or agent can pick it up.
---

# handoff: leave it ready to pick up

Whoever comes next reads the Linear issue, the branch and the pull request. Put what
they need there, not in this chat. With no issue yet, open one in the Website team.

1. **Save the work** as a commit with a valid type, hooks on (no `--no-verify`). Look at
   `git status` first and add only the work: no `.dev.vars`, no scratch files.

   ```sh
   git add <the files>
   git commit -m "chore(<scope>): wip, <what state it is in>"
   git push -u origin HEAD
   ```

2. **No new pull request.** Don't open a draft. Open a pull request only if the user
   asks for one or approves it; the pushed branch and the Linear comment are enough to
   pick it up.
3. **Comment on the Linear issue** (`save_comment`):

   ```markdown
   Stopped at: <what works, and the commit>
   Left: <the remaining steps, in order>
   Open questions: <what needs a decision, and from whom>
   Gotchas: <what cost time>
   Branch: <branch>, pull request #<number> if there is one, preview <link if any>
   ```

4. **Release the issue:** `assignee: null`, `state: "Todo"`.
5. **Clean up:** stop the `pnpm dev` or `astro preview` processes you started, by PID.
6. **Tell the user** in two or three lines, with the issue link.
