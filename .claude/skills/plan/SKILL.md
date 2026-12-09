---
name: plan
description: Use when a site task is large, unclear or touches several parts (pages, docs, the Worker), before writing code - to settle what to build, pick an approach and write a plan.
---

# plan: decide before building

A skill pack of your own for brainstorming and plans still applies; this one adds what
a plan for this site has to account for.

## Steps

1. **What and why.** Read the Linear issue. Ask the user only what the request and the
   site don't answer, one question at a time.
2. **Read what it touches**: the README's "Where things are", `GLOSSARY.md`, and the
   ADRs in `agents/adr/` (the docs render here because of ADR 0001).
3. **Account for the site's constraints:**
   - **One source of facts:** `src/site.ts`, and `docs/docs.json` variables that match it.
   - **Workers:** every package and API must run there; secrets via `cf workers secrets update`.
   - **Two renderers** for the docs: this site and Mintlify.
   - **Both themes,** narrow screens, motion that respects reduced motion.
   - **SEO and sharing:** the head (`src/seo.ts`), the link preview card
     (`src/og-cards.ts`), the sitemap, the Markdown copy for agents (`/…md`, `llms.txt`).
   - **Privacy:** PostHog only after consent; a new form or tracker goes in `/privacy`.
   - **No deploy needed** for a release: the site follows GitHub.
4. **Two or three approaches** with their trade-offs, and your pick. The user picks.
5. **Write it down**: in the Linear issue for one pull request; a design in the issue's
   description plus an ADR in `agents/adr/` for a lasting decision. Never in `docs/`:
   the site publishes that folder.
6. **Size it.** Several pull requests: a Linear project in the Website team, one issue
   per pull request.

Done when the user approved the approach. Then build with `lfg`.
