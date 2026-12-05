# 3. Pick the language by country, and remember the switcher

Date: 2026-12-05. Status: accepted. Replaces the "No detection" point of
[ADR 2](0002-translate-the-site-through-poeditor.md).

## Context

Dutch and Spanish are live. A visitor from the Netherlands who opens arakun.ai sees the
English page and has to find the switcher in the footer, and the site forgets their pick
on the next visit.

## Decision

- **The switcher remembers:** a click on a language sets the `lang` cookie for a year.
  It is a cookie, not local storage, because the Worker must read it before it renders.
- **The Worker picks:** when a browser opens the English URL of a translated page, the
  Worker sends it with a 302 to the same page in the language from the cookie, or else in
  the language of the visitor's country (`request.cf.country`). Everyone else gets
  English. The rules are in `src/language-choice.ts`.
- **Only English URLs move.** A link to `/nl/features` always opens that page, so shared
  links and search results work, and crawlers can reach every language. Crawlers, POST
  requests and requests that don't ask for HTML are never sent on.
- **Belgium** speaks Dutch and French, so a Belgian visitor gets Dutch only when the
  browser's `Accept-Language` asks for it.
- **Detection sets no cookie.** Only a click in the switcher does, so a visitor who
  travels gets the language of where they are until they pick one.
- **Links from English-only pages** (the blog, the docs) follow the cookie, so a Dutch
  visitor who reads the blog goes back to Dutch pages.

## Consequences

- The redirect carries `cache-control: private, no-store`, so no cache serves one
  visitor's language to another.
- Search engines see the English page at the English URL, since they crawl from the US
  without the cookie; `hreflang` links point them at the others.
- The privacy page names the `lang` cookie and the use of the country.
