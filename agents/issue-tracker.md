# Issue tracker: Linear

Issues and specs for this repo live in Linear, in the **Website** team (key `WEBSITE`,
under the parent team Arakun). Use the Linear MCP tools (`mcp__plugin_linear_linear__*`).
The app has its own repo (ArakunHQ/arakun); its issues go in the **Arakun** team, not here.

GitHub Issues on ArakunHQ/arakun.dev are not the tracker. Don't file there.

## Conventions

- **Create an issue**: `save_issue` without `id`, with `team: "Website"`, a `title` and a
  Markdown `description`. Check `list_issues` (team `Website`, `query`) for a duplicate
  first.
- **Read an issue**: `get_issue` with the identifier, such as `WEBSITE-12`. It leaves out
  the discussion, so also call `list_comments`.
- **List issues**: `list_issues` with `team: "Website"`, and filters for `label`, `state`,
  `assignee` or `project`. Results come in pages: follow `cursor` while `hasNextPage` is
  true.
- **Make an issue a sub-issue of a parent**: `save_issue` with `parentId` set to the
  parent's identifier.
- **Blocking**: Linear's native relations. Set `blockedBy` (or `blocks`) on `save_issue`.
  A ticket is unblocked when every blocker is in a completed or canceled state.
- **Comment on an issue**: `save_comment` with the issue identifier and a Markdown body.
- **Apply / remove labels**: `save_issue` with `addLabels` / `removeLabels`. Don't pass
  `labels`, which replaces the whole set.
- **Close**: post the explanation with `save_comment`, then `save_issue` with a `state`
  of type completed (Done) or canceled. Call `list_issue_statuses` for team `Website` if
  you are unsure of the names.

Put long agent-only detail (plans, file lists, logs) in a collapsible section at the end
of the description:

```
+++ Agent notes

...

+++
```

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as
feature requests; `/triage` reads this flag.)_

Pull requests stay on GitHub (ArakunHQ/arakun.dev) and follow the rules in AGENTS.md.

## When a skill says "publish to the issue tracker"

Create a Linear issue in the Website team.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is one Linear issue with **child** issues as tickets.

- **Map**: an issue in team Website with the label `wayfinder:map`. It holds the Notes /
  Decisions-so-far / Fog body. Create the label with `save_issue_label` the first time.
- **Child ticket**: a sub-issue of the map (`parentId`). Labels: `wayfinder:<type>`
  (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the
  driving dev.
- **Blocking**: see **Blocking** under Conventions.
- **Frontier query**: list the map's open sub-issues, drop any with an open blocker or an
  assignee; first in map order wins.
- **Claim**: `save_issue` with `assignee: "me"`, the session's first write.
- **Resolve**: `save_comment` with the answer, move the issue to Done, then append a
  context pointer (gist + link) to the map's Decisions-so-far.
