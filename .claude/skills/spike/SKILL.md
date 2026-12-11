---
name: spike
description: Use when the user wants a quick throwaway experiment on the site - a layout idea, a library, a Worker trick - to learn whether it works, not code to keep.
---

# spike: learn fast, keep nothing

- **Say the question** in one line, and what result answers it.
- **Its own branch** from `origin/main` (`spike/<topic>`). No issue, no pull request.
  A pushed branch gets no preview; show it with `pnpm dev` and screenshots, or open a
  pull request (not a draft) only if the user asks for a preview link, and close it after.
- **Time-box it.** Shortcuts are fine; the rules that protect others are not: no
  secrets in commits, no package with a GPL, LGPL or AGPL license, nothing deployed
  to arakun.ai.
- **End** with the question, the answer, the evidence (a screenshot, numbers from
  `web-perf`), and what a real version needs. Building it for real is new work from
  `origin/main` (`plan` or `lfg`). Delete the branch when the user is done.
