# Instructions for Mintlify's agent

These docs are rendered by arakun.dev at `/docs`, not by Mintlify. Its build fails on
anything it can't render, so follow these rules in every page.

## Components

Use only these components:

- Callouts: `<Note>`, `<Tip>`, `<Warning>`, `<Danger>`, `<Check>`
- `<Steps>` with `<Step title="…">`
- `<Tabs>` with `<Tab title="…">`
- `<Columns cols={2}>` with `<Card title="…" href="/<slug>" icon="…">`. The icon is a
  name from https://lucide.dev/icons.
- `<AccordionGroup>` with `<Accordion title="…">`
- `<CodeGroup>` around code blocks, each with a language and a title, such as
  ` ```sh macOS and Linux `
- `<Frame>` around images, `<ParamField path="…" type="…" required>` for a flag or
  option, and `<kbd>` for a key
- `<video src="https://…/video.m3u8" title="…" />` for a video, such as one on
  Cloudflare Stream. Give it a `title` that says what it shows. The website plays it in
  its own player and uses only `src`, `title` and `poster`, so don't rely on `autoPlay`,
  `loop` or a theme `className` for it.

Don't use any other component, such as `<Info>`, `<CardGroup>`, `<Expandable>`,
`<ResponseField>`, `<Tooltip>` or `<Update>`. Leave a blank line inside a component
around Markdown.

## Pages and links

- Every page has a `title` and a `description` in its frontmatter, and is listed in a
  group in `docs.json`. A page in no group fails the build.
- Link to another page as `/<slug>`, such as `/install` or `/install#check-your-setup`.
  The page must exist.
- Images live in `images/` and are written as `/images/<name>`. For an image per theme,
  use `className="block dark:hidden"` (light) and `className="hidden dark:block"` (dark).

## Facts

Write `{{version}}`, `{{installUrl}}`, `{{installServerUrl}}` and `{{privacyEmail}}` for
these facts. Don't add a variable to `docs.json` or change its value: they must match the
website's `src/site.ts`, and a person bumps both together.
