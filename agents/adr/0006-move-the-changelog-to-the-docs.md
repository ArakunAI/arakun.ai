# 6. Move the changelog to the docs

Date: 2026-12-28. Status: accepted.

## Context

The docs are a site of their own since ADR 0005. The changelog stayed here, as a page with
its own layout, a filter, and code to read each release's entry from GitHub.

## Decision

- The changelog is at arakun.ai/docs/changelog, in ArakunAI/docs. That repository reads the
  releases from GitHub by itself.
- `/changelog` and `/changelog.md` redirect there for good. A link to one release, such as
  `/changelog#v0.51.0`, lands on the same release.
- This site still reads the releases, for the version, the downloads and the ship log on the
  About page. It keeps only the title of each one.

## Consequences

- A changelog fix no longer deploys the website.
- Two Workers ask GitHub for the releases. Each needs its own `GITHUB_TOKEN` secret.
- The titles of the first releases, up to v0.16.1, are in both repositories. They don't
  change.
- The docs must have the page before this site redirects to it.
