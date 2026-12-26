/**
 * Arakun website: TanStack Start on Cloudflare Workers.
 * https://developers.cloudflare.com/cf/projects/cloudflare-config/
 */
import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'arakun-website',
    compatibilityDate: '2026-11-13',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: '@tanstack/react-start/server-entry',
    // Only the domains below serve the site; no workers.dev address.
    workersDev: false,
    // One request in ten is logged. Cloudflare copies a rate that is set once to logs
    // and traces, and `cf deploy` assumes 1 for a rate this file leaves out. After a
    // change in the dashboard it then sees a conflict and stops (see "Deploys" in
    // README.md), so each rate is set here. Traces stay off.
    observability: {
      enabled: true,
      headSamplingRate: 0.1,
      logs: { headSamplingRate: 0.1 },
      traces: { enabled: false, headSamplingRate: 0.1 },
    },
    // The site's domains. Deploying without them detaches them from this Worker,
    // which takes the site down. The site is arakun.ai; the other names redirect to it
    // (src/start.ts). Email is on arakun.ai too; the old arakun.dev addresses still
    // arrive (Email Routing). events.arakun.dev and the subdomains below stay on
    // arakun.dev. times.arakun.dev is the Arakun Times (another
    // Worker), and *.arakun.dev/* is the phone relay. docs.arakun.dev was the Mintlify
    // docs; the Worker sends it on to /docs (src/start.ts). A custom domain can't sit on
    // a DNS record it doesn't own, so the deploy fails while the docs CNAME exists.
    // Keep the order Cloudflare returns them in: `cf deploy` counts another order as a
    // conflict, like the rates above.
    domains: ['arakun.dev', 'docs.arakun.dev', 'www.arakun.dev', 'arakun.ai', 'www.arakun.ai'],
    // Secrets (GITHUB_TOKEN, MINTLIFY_ASSISTANT_KEY, LINEAR_API_KEY, POSTHOG_SUPPORT_KEY,
    // SUPSYS_FORMS_TOKEN) are set on the Worker with `cf workers secrets update`, and are
    // all optional, so none is declared here.
    env: {
      // PostHog project 736741 (US Cloud), for analytics and error reports. The token is
      // public: posthog-js sends it from every browser. Empty turns PostHog off, in the
      // browser and the Worker.
      //
      // Why US Cloud and not EU Cloud (https://eu.i.posthog.com, data in Frankfurt):
      // - The site is run by a US company (Arakun; see operator in src/site.ts), so the
      //   data it controls is in the US either way.
      // - EU Cloud still has PostHog, Inc. as the processor, and its DPA says it may
      //   process data in the US too (clause 10.2).
      // - EU Cloud is a separate instance. Moving means a new project and token, and the
      //   history stays behind.
      // For EU visitors, the cookie banner (src/analytics.ts) asks consent first, and a
      // DPA with PostHog makes it our processor (GDPR Art. 28). The DPA is self-serve at
      // https://us.posthog.com/legal, on any plan. Where data counts as a transfer, the
      // DPA covers it with PostHog's Data Privacy Framework certification, and with the
      // EU Standard Contractual Clauses (module 2) as the fallback.
      //
      // POSTHOG_HOST is PostHog's managed reverse proxy, a CNAME to PostHog's US Cloud.
      // Ad blockers drop requests to *.posthog.com, and miss a host on our own domain.
      POSTHOG_PROJECT_TOKEN: bindings.text('phc_kXKrLfaWumKa3mfXcFVBCRpyKa6DZiUv7hCkQW2epLQZ'),
      POSTHOG_HOST: bindings.text('https://events.arakun.dev'),
      // The docs' project on Mintlify (arakun.mintlify.site), for search and the assistant
      // (src/docs-search.ts). Its key is the secret MINTLIFY_ASSISTANT_KEY.
      MINTLIFY_DOMAIN: bindings.text('arakun'),
      // The PostHog project where the contact form (src/contact-delivery.ts) opens help
      // tickets. The key is the secret POSTHOG_SUPPORT_KEY.
      POSTHOG_PROJECT_ID: bindings.text('736741'),
      // Our own support system (Supsys), by its origin: the support chat talks to it
      // instead of PostHog Support, as a live chat with a person while one is online and a
      // ticket answered by email when nobody is (src/support-chat.ts), /help/tickets shows
      // a visitor's tickets, and with the secret SUPSYS_FORMS_TOKEN (Supsys's
      // FORMS_API_TOKEN) the contact form's help topic opens its ticket there
      // (src/contact-delivery.ts). Remove it to put the chat and the form back on PostHog
      // Support.
      SUPSYS_URL: bindings.text('https://support.arakun.ai'),
      // The support chat (src/support-config.ts) talks to PostHog Support from the browser
      // with this token. It is public like the project token: PostHog's support widget
      // sends it from every browser, and it can only open and read the visitor's tickets.
      POSTHOG_SUPPORT_TOKEN: bindings.text('gLqqXWN1Xsy-2WH195ZoU14jiFqa1-VmhPPE-dTials'),
      // The Arakun team in Linear, where bug reports and ideas from the contact form become
      // customer requests, as the app's feedback does. The key is the secret LINEAR_API_KEY.
      LINEAR_TEAM_ID: bindings.text('8b4b9034-fa97-447d-b9db-04ee52b0f360'),
      // Email from the contact form, through Cloudflare Email Service (arakun.ai must be
      // onboarded for sending). It sends from one address, and only to the inboxes the
      // form names (mailRecipients in src/contact.ts), so no visitor can make it mail
      // anyone else.
      CONTACT_EMAIL: bindings.sendEmail({
        allowedSenderAddresses: ['contact@arakun.ai'],
        allowedDestinationAddresses: [
          'sales@arakun.ai',
          'privacy@arakun.ai',
          'karlo@arakun.ai',
          'rik@arakun.ai',
        ],
      }),
      // Per visitor, a minute at a time: the assistant spends Mintlify credits on every
      // question, and anyone can call these routes. The contact form files a ticket, an
      // issue or an email for each message, so a visitor gets three a minute.
      DOCS_SEARCH_LIMIT: bindings.rateLimit({
        namespace: '1001',
        simple: { limit: 60, period: 60 },
      }),
      DOCS_ASK_LIMIT: bindings.rateLimit({ namespace: '1002', simple: { limit: 10, period: 60 } }),
      CONTACT_LIMIT: bindings.rateLimit({ namespace: '1003', simple: { limit: 3, period: 60 } }),
    },
  },
})
