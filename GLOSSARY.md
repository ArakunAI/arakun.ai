# arakun.dev

The public website for Arakun: what visitors read, download and send to us.

## Language

**Data request**:
A visitor's request to see, delete or correct what we hold about them, or to leave a list. A person handles it by hand and answers only to the email address it gives.
_Avoid_: GDPR request, removal request, privacy ticket

**Data area**:
One place where we hold data about a visitor: site analytics, app reports, the Pro waitlist, the beta list or contact form messages.
_Avoid_: data category, data source

**Analytics id**:
The random id PostHog keeps in a visitor's cookie after they accept analytics. It is the only way to find their site analytics.
_Avoid_: distinct id, cookie id

**Telemetry id**:
The random id in the app's `telemetry-id` file. It is the only way to find a person's app reports.
_Avoid_: device id, user id

**Site language**:
A language the site has a message file for (`messages/<language>.json`). English is the **Source language**; the others put their code in front of the path, as in `/nl/features`.
_Avoid_: locale (except in Paraglide's own settings), translation

**Source language**:
English: the language the site is written in. Its pages keep their URLs with no prefix.
_Avoid_: default language, base locale

**Translated page**:
A page offered in every **Site language**: home, features, download, pro, about, contact, privacy, the beta invite page and the blog. The docs, with the changelog, are not.
_Avoid_: localized page

**Live language**:
A **Site language** a person has read in full and listed in `liveLanguages`. Only live languages are in the switcher and the sitemap and open to search engines.
_Avoid_: enabled language, published language

**Fallback text**:
The English text a **Translated page** shows where its language has no translation yet.
_Avoid_: default text, missing string

## Relationships

- A **Data request** names one kind (see, delete, correct, leave a list) and one or more **Data areas**
- A **Data request** about site analytics carries the **Analytics id**; one about app reports carries the **Telemetry id**
- A **Translated page** has one URL per **Site language**; only **Live languages** are indexed
