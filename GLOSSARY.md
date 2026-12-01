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

## Relationships

- A **Data request** names one kind (see, delete, correct, leave a list) and one or more **Data areas**
- A **Data request** about site analytics carries the **Analytics id**; one about app reports carries the **Telemetry id**
