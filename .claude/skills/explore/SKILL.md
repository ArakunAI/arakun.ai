---
name: explore
description: Use when the user asks how part of arakun.ai works, where something lives, or why the site behaves a certain way, and no change is wanted yet.
---

# explore: answer from the code

Read only: no edits, no issue, no branch.

## Where to look

- **The map:** the README's "Where things are", then its sections on the docs, the
  blog, the contact form, the changelog sync, analytics, releases, deploys and previews.
- **The words and decisions:** `GLOSSARY.md` and `agents/adr/`.
- **The live site:** `curl -s https://arakun.ai/<path>.md` or `/docs/llms.txt` for the
  Markdown copies.
- **The history:** `git log --oneline -S '<symbol>'`, `gh pr view <number>`.
- **The app** is another repository (ArakunAI/arakun), and so are the docs (ArakunAI/docs),
  which follow the app's README.

## Answer

The answer first, in a sentence or two, then the path through the code as `file:line`,
in the order it runs. Say what you didn't check. If it turns into a change, name the
mode that fits and ask before switching.
