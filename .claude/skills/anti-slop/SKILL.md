---
name: anti-slop
description: Use before committing or opening a pull request on the site, and when the user calls something slop, verbose or AI-sounding - page text, docs, blog posts, code, comments, commit and pull request text.
---

# anti-slop: every line earns its place

Slop looks like work but tells the reader nothing: filler words, comments that repeat
the code, abstractions with one user, a pull request body that replays the session. On
a website, visitors see it too.

Run this pass on your own diff before every commit that leaves your machine. `lfg`,
`review` and the content skills call it at that point. Vale checks spelling and style;
this checks filler and leftovers.

## The pass

1. **List the suspects:**

   ```sh
   sh .claude/skills/anti-slop/slop-check.sh            # lines this branch adds
   sh .claude/skills/anti-slop/slop-check.sh --commits  # its commit messages
   gh pr view --json body --jq .body | sh .claude/skills/anti-slop/slop-check.sh --text -
   ```

   Each hit is a question: rewrite it, or keep it when the word is the right one.

2. **Read the diff as a visitor and a reviewer** (`git diff origin/main...`) for what a
   script can't see, and rewrite into the shape below.

## What it should look like

**Text on the site, docs and blog** (the brand voice: say what happened, then stop):

- One idea per sentence, in plain words; someone reading their third language follows it.
- Concrete: the command, the button, the platform, the number.
- Facts first; no cheering ("powerful", "seamless"), no vague promises.
- A heading says what the section holds; a button says what it does.

**Comments** say why: the constraint, the browser quirk, the issue. A comment that
restates the next line goes.

**Code** is the smallest that does the job: no helper or option with one caller, no
checks for states that can't happen, no leftover `console.log`, commented-out code or
`@ts-ignore`, names from `GLOSSARY.md`.

**Pull request body**: the template in about 150 words; who is affected, what a visitor
now sees, what was really checked. No headings with nothing under them, no emoji beyond
the template's.

**Facts you don't have** (a browser you didn't open, a number you didn't measure) are
never invented: ask, or leave a `[bracketed]` gap and say so.

## Before and after

> Arakun seamlessly empowers developers to effortlessly orchestrate multiple AI agents.

> Run Claude Code, Codex and six other agents side by side, each on its own git worktree.

## Done when

`slop-check.sh` is clean or every remaining hit is kept on purpose, and the text reads
like the pages around it.
