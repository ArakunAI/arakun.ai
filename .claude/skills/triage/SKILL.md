---
name: triage
description: Use when sorting, labelling or grooming the Website team's issues in Linear, or deciding what an incoming site issue needs.
---

# triage: sort the Website issues

The site's issues are in Linear's **Website** team (`WEBSITE`). App issues belong in
the Arakun team: move one that is about the app, with a comment.

For each issue:

1. **Read it** with every comment (`get_issue`, `list_comments`) and its screenshots
   (`extract_images`). Open the page it names on arakun.dev.
2. **Duplicate?** `list_issues` with `team: "Website"`, a `query`, closed ones too. A
   duplicate goes to Duplicate with `duplicateOf` and a comment.
3. **Fields:** one type label (Bug, Feature or Improvement), `documentation` for the docs,
   `accessibility` when it fits; priority (never 0; Urgent only when the site is broken
   for visitors now); estimate. Change labels with `addLabels` / `removeLabels`.
4. **State label:** `needs-info` (ask a specific question), `ready-for-agent` (what is
   wrong, where, and how to know it's fixed), `ready-for-human` (needs judgment, an
   account or a design), `wontfix` (say why; Canceled). Drop `needs-triage`.

Report a short table: issue, what you set, and why where it isn't obvious. Ask before
creating labels, closing someone's recent issue, or raising anything to Urgent.
