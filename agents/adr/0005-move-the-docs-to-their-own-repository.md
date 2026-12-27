# 5. Move the docs to their own repository, on Fumadocs

Date: 2026-12-28. Status: accepted. Replaces ADR 0001.

## Context

Since ADR 0001 this site has rendered Mintlify-format pages itself, with our own copy of
each Mintlify component. Mintlify was left with three jobs: its agent wrote most changes
to the pages, and its API ran the docs' search and the assistant.

That meant two renderers to satisfy, about 2,000 lines of docs code here, a paid outside
service, and visitors' questions going to another company.

## Decision

- The docs move to ArakunAI/docs, a public repository with a Fumadocs site. Mintlify goes.
- The docs keep their URLs. Their Worker, `arakun-docs`, has the route `arakun.ai/docs*`.
  A route comes before a custom domain, so it answers `/docs` and this site's Worker
  answers the rest.
- Search is Fumadocs' own, in the docs' Worker.
- There are no AI answers.
- A person runs the docs repository's `docs-sync` skill after an app release. Mintlify's
  agent did this before.
- `docs.arakun.dev` stays a domain of this site's Worker, which redirects it to `/docs`.

## Consequences

- A docs change no longer builds or deploys the website, and the other way round.
- The docs have a header and styles of their own. A change to the brand's colors or fonts
  has to be made in both repositories.
- Links from this site to a docs page are no longer checked by the build.
- The app's version is a fact in both repositories. This site reads the latest release
  from GitHub and keeps a fallback; the docs name the version they describe.
- The docs are up to date only when somebody runs `docs-sync`.
- `pnpm dev` and preview deploys of this site have no `/docs`.
- To go back, remove the route. While this site still has its own `/docs`, that brings the
  old pages back at once; after that, revert the removal first.
