---
name: site-copy
description: Use when writing or reviewing the words on arakun.dev - headlines, leads, buttons, page titles and descriptions, form text, errors, the cookie banner - or fixing what Vale flags.
---

# site-copy: the words on the site

The voice is the Arakun brand's: say what happened, then stop. Plain words for someone
reading their third language, short sentences, facts before feelings, real names.

## Rules

- **Name the thing:** Claude Code, Codex, `arakun open`, Linux, Windows, macOS. The list
  of agents comes from `agents` and `agentList` in `src/site.ts`; never retype it.
- **The app's words:** environment (not worktree, except to explain), session (not
  chat), palette, Workspace panel, notice. `GLOSSARY.md` here, and "Words in the
  interface" in the app's CONTRIBUTING.md.
- **Headlines** say what Arakun does for the reader, in their words; no `powerful`,
  `seamless`, `revolutionary`, `AI-powered`.
- **Buttons** say what happens: "Download for macOS", "Copy", "Send". Errors say what
  happened and what to do now, with the address to write to when a form can't send.
- **Titles and descriptions:** `tab` in `pages` about 60 characters with the brand at
  the end; descriptions one or two sentences that stand alone in a search result.
- **Facts** (version, prices, counts, dates) from `src/site.ts` or measured; never typed
  into a page.
- **American English**, straight quotes, sentence case in headings.

## Check

```sh
PATH="$PWD/node_modules/.bin:$PATH" vale docs content *.md
sh .claude/skills/anti-slop/slop-check.sh
```

A real name Vale doesn't know goes in `.vale/styles/config/vocabularies/Arakun/accept.txt`;
never turn a rule off to pass. Read the text on the page itself, at 390px, where a long
word or button label shows up first.
