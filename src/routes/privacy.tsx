import { createFileRoute, Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { reopenConsent, useAnalytics } from '#/analytics'
import { InlineContact } from '#/components/contact'
import { SiteLink } from '#/components/site-link'
import { PageHeader } from '#/components/ui'
import { docPath } from '#/docs-data'
import { innerPageHead } from '#/seo'
import { pages, site } from '#/site'

const page = pages.privacy

export const Route = createFileRoute('/privacy')({
  head: () => innerPageHead(page),
  component: Privacy,
})

// The day the policy last changed in substance: pages.privacy.updated, shown at the top and bottom.
const updated = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(
  new Date(page.updated)
)

// The data request form in "Your choices"; the link at the top opens it.
const REQUEST_ID = 'data-request'

const mail = <a href={`mailto:${site.privacyEmail}`}>{site.privacyEmail}</a>

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  )
}

function Privacy() {
  return (
    <>
      <PageHeader
        fact={`Updated ${updated}`}
        label={page.label}
        lead={page.lead}
        title={page.title}
      />
      <div className="wrap">
        <article className="prose privacy">
          <Section title="Who runs this site">
            <p>
              arakun.ai is run by {site.operator.name}, {site.operator.address}.{' '}
              {site.operator.name} is also responsible for the reports the Arakun app sends.
              Questions about your data go to {mail}. To see, delete or correct what we hold about
              you, <a href={`#${REQUEST_ID}`}>make a data request</a>.
            </p>
          </Section>

          <Section title="Without your consent">
            <p>
              Until you accept the cookie banner, the site loads no analytics. It keeps two things
              in your browser's local storage, and they never leave it:
            </p>
            <ul>
              <li>your answer to the banner, so it does not ask again</li>
              <li>your light or dark theme</li>
            </ul>
            <p>
              If you pick a language at the bottom of a page, a cookie (<code>lang</code>) remembers
              it for a year, so the site opens in that language next time. It holds only the
              language.
            </p>
            <p>
              Cloudflare runs the site. It sees each request, including your IP address, to deliver
              the page and keep the site safe from abuse. It also tells the site which country a
              request comes from, so a first visit opens in that country's language. The site does
              not keep it. Videos on the blog and in the docs come from Cloudflare Stream, so
              Cloudflare sees those requests too.
            </p>
          </Section>

          <Section title="If you accept: analytics">
            <p>
              We use PostHog to learn which pages people read and where the site breaks. PostHog
              then collects:
            </p>
            <ul>
              <li>the pages you visit and the page that sent you here</li>
              <li>the links and buttons you click, but never what you type</li>
              <li>how far down a page you scroll, and which parts of it you reach</li>
              <li>
                your browser, operating system, screen size and rough location (country and city)
              </li>
              <li>how fast pages load</li>
              <li>errors in the page</li>
            </ul>
            <p>
              PostHog stores a cookie with a random id, so it can tell one visit from the next. It
              uses your IP address to estimate your location and does not keep it. It does not
              record your screen, and it does not build a profile with your name or email: we never
              ask for them.
            </p>
            <p>We use this data only to improve the site. We do not sell it or use it for ads.</p>
          </Section>

          <Section title="Error reports from the server">
            <p>
              When the site's server fails, it reports the error to PostHog, with or without your
              consent: the address of the page without its query, the kind of request, and the
              error. It sets no cookie and does not send your IP address or browser. If you accepted
              analytics, the report carries your PostHog id, so we can see what led to the error.
            </p>
          </Section>

          <Section title="Download and install counts">
            <p>
              When you download Arakun from this site or run the install script, which downloads
              Arakun through this site too, the site's server counts it, with or without your
              consent: the file and version, the page and the part of it you clicked, and the site
              that sent you (its name only). For the install script it notes whether curl, wget,
              PowerShell or a browser fetched it. It sets no cookie and does not send your IP
              address or browser. If you accepted analytics, the count carries your PostHog id, so
              we can see which pages lead to a download.
            </p>
          </Section>

          <Section title="In the Arakun app">
            <p>
              The app can send crash reports and usage counts to the same PostHog project. It sends
              nothing until you answer. On first launch it asks "Send crash reports and usage
              counts?". Closing the question answers nothing, and the app asks again the next time
              it starts.
            </p>
            <p>You choose each of these on its own. Both stay off until you agree:</p>
            <ul>
              <li>
                <strong>Crash reports:</strong> when the app crashes, the error message and the
                place in the code where it happened (the stack trace). Before the message leaves
                your computer, the app replaces your home folder with <code>~</code> and removes
                paths, links, email addresses and anything that looks like a key or token. When an
                agent stops with an error, the report holds the agent's name and version number
                (only the number), a fixed category such as "rate limited" or "not signed in", the
                step that failed (such as starting the agent or a turn), the agent's error code or
                exit code, and whether the session's folder still exists. It never holds the error's
                text.
              </li>
              <li>
                <strong>Usage counts:</strong> app launched, session started (with the agent's
                name), agent turn finished, project added, environment created, a built-in view
                opened (with its name) and a browser tab opened.
              </li>
            </ul>
            <p>
              Every report carries the app's version, your operating system and its CPU
              architecture. The app never sends your prompts, the agents' replies, file contents,
              URLs or project names.
            </p>
            <p>
              Reports carry a random id, kept in a file named <code>telemetry-id</code> in the app's
              data folder. It is not tied to any account. PostHog builds no profile from it, and it
              does not keep your IP address or use it to find your location. If you delete the file,
              the app makes a new id. The <SiteLink href={docPath('crash-reports')}>docs</SiteLink>{' '}
              say where the folder is.
            </p>
          </Section>

          <Section title="Feedback and surveys in the app">
            <p>
              You can tell us about a bug, a missing feature or something that is hard to use. Each
              of these sends only what is described here:
            </p>
            <ul>
              <li>
                <strong>Feedback forms:</strong> Send Feedback, or "Tell us what happened" after an
                agent error or after the app quit unexpectedly. When you press Send, the app sends
                your answers as you wrote them, even with crash reports and usage counts off.
                Pressing Send is your yes. After an error, the answer also holds the error's
                category, the agent's name and a link to the crash report, if one was sent.
              </li>
              <li>
                <strong>Your email:</strong> the feedback form asks for an email address so we can
                reply. It is optional. We use it only to answer your feedback.
              </li>
              <li>
                <strong>Surveys:</strong> short questions we write in PostHog. The app shows them
                only with usage counts on, at most once per launch. It fetches them in a request
                without your id. Whether you answer or close a survey is sent too, so we know how
                many people answer.
              </li>
              <li>
                <strong>Feedback from agents:</strong> an agent running in the app can report a
                problem in Arakun itself, only with usage counts on and at most five times an hour
                per environment. It sends the kind of report, its text and the agent's name. Before
                the text leaves your computer, the app removes paths, links, email addresses and
                anything that looks like a key or token. A notice tells you, and the Inbox shows the
                full text.
              </li>
            </ul>
            <p>
              Each answer carries the app's version, your operating system and the id in{' '}
              <code>telemetry-id</code>. It never holds your prompts, the agents' replies, file
              contents or project names, unless you write them into your answer.
            </p>
            <p>
              A bug, feature or usability report may become a public issue in the app's GitHub
              repository, so we can track it in the open. The issue holds the text with paths,
              links, email addresses and keys removed, the kind of report, the app's version and
              your operating system. It never holds your email address or your id.
            </p>
            <p>
              We handle support and feedback in PostHog. We may use AI, such as PostHog's AI
              features, to sort, summarize and help answer what you send. The AI sees the answer and
              what it carries, as described above. It makes no decision about you on its own: a
              person reads the result.
            </p>
            <p>
              We may copy feedback into Linear, the tool we use to plan our work, so we can follow
              it up. That copy holds your answer and, if you gave it, your email address.
            </p>
          </Section>

          <Section title="The Arakun Pro waitlist">
            <p>
              If you join the waitlist on the <Link to="/pro">Arakun Pro</Link> page, we store your
              email address, the features you ticked, the time you joined and, if you write one,
              your answer to what you would use Pro for, in PostHog. We use them only to tell you
              about Arakun Pro and to decide what to build first. This works without the cookie
              banner: it sends nothing about your visit.
            </p>
          </Section>

          <Section title="Beta invites">
            <p>
              We share private invite links with some communities, so their members can test betas
              first. If you sign up through one, we store your email address, the community the link
              belongs to, the computers and betas you ticked, the time you joined and, if you give
              them, your GitHub username and your answer to what you build, in PostHog. We use them
              only to invite you to betas. Like the waitlist, this sends nothing about your visit.
            </p>
          </Section>

          <Section title="The contact form">
            <p>
              The <Link to="/contact">contact form</Link> sends your message, and the name, email
              address and company you give, to the place that answers that kind of message. It works
              without the cookie banner and sends nothing about your visit.
            </p>
            <ul>
              <li>
                <strong>Help:</strong> a ticket in our support inbox in PostHog, with your name and
                email address. PostHog emails you from our support address, so we can answer you by
                email.
              </li>
              <li>
                <strong>Bugs and feature ideas:</strong> a customer request in Linear, with your
                message and, if you gave it, your email address. The issue it belongs to holds your
                message with links, email addresses, keys and file paths removed, and may become a
                public issue in the app's GitHub repository. It never holds your email address.
              </li>
              <li>
                <strong>Problems in the docs:</strong> an issue in the website's part of Linear,
                with your message, the docs page you sent it from and, if you gave it, your email
                address.
              </li>
              <li>
                <strong>Data requests:</strong> an email to {site.privacyEmail}, sent through
                Cloudflare, with what you ask, the data you picked, the id from{' '}
                <code>telemetry-id</code> if you gave it and, if you accepted analytics in this
                browser, its PostHog id, so we can find your site analytics. We answer only to the
                email address you give.
              </li>
              <li>
                <strong>Sales and the founders:</strong> an email to {site.salesEmail} or the
                founder you picked, sent through Cloudflare, with your address to reply to.
              </li>
            </ul>
            <p>
              Before your message leaves the site, it takes out anything that looks like a key or a
              token. To stop floods, the site counts how many messages each IP address sends in a
              minute. That count is not stored.
            </p>
          </Section>

          <Section title="The support chat">
            <p>
              The chat in the corner of each page sends your messages, your name and your email
              address to our support inbox in PostHog, with the page you started on. It asks for
              your name and email so we can answer you by email. It works without the cookie banner:
              nothing is sent until you write, and nothing about your visit goes with it.
            </p>
            <p>
              So you find the conversation again on the next page, your browser keeps two random
              ids, the conversation's id, and your name and email in its local storage, under{' '}
              <code>support-chat</code>. The ids are not your analytics id. While a conversation is
              open, the chat asks PostHog for new answers every few seconds. Clear your site data to
              forget the conversation.
            </p>
          </Section>

          <Section title="Posts from X on the blog">
            <p>
              Some blog posts show a post from X, such as a video. The page shows its text and a
              link, and loads nothing from X. Only when you press the button to play it does your
              browser load X's player from X Corp. X then receives your IP address and browser, and
              may set cookies and use them to track you, under X's own privacy policy. We ask X not
              to use the visit to personalize what you see.
            </p>
          </Section>

          <Section title="Why we may do this">
            <p>
              Analytics on the site, the app's crash reports and usage counts, feedback and survey
              answers, the waitlist, beta invites and the contact form run on your consent (GDPR
              Art. 6(1)(a)). Data requests run on our legal duty to answer them (Art. 6(1)(c)).
              Server error reports run on our legitimate interest in keeping the site working, and
              download and install counts on our legitimate interest in knowing how many people get
              the app (Art. 6(1)(f)).
            </p>
          </Section>

          <Section title="Where it is stored">
            <p>
              PostHog, Inc. stores the data from the site and the app on its servers in the United
              States, as our processor under a data processing agreement. For visitors in the EU,
              the UK and Switzerland, that agreement relies on PostHog's Data Privacy Framework
              certification and on the EU Standard Contractual Clauses.
            </p>
            <p>
              Reports that become a GitHub issue are public on GitHub, Inc.'s servers in the United
              States, and anyone can read them.
            </p>
            <p>
              Linear Orbit, Inc. stores the feedback we copy into Linear, and the bug reports, ideas
              and docs reports from the contact form, on its servers in the United States, as our
              processor under a data processing agreement that relies on the EU Standard Contractual
              Clauses.
            </p>
            <p>
              Cloudflare, Inc. delivers the emails from the contact form to our inboxes, as our
              processor under its data processing addendum.
            </p>
          </Section>

          <Section title="How long we keep it">
            <p>
              We keep the site's analytics and error reports, and the app's reports, feedback and
              survey answers, for one year. Then PostHog deletes them. A GitHub issue, feedback in
              Linear and a message from the contact form stay until we delete them; ask us and we
              will. PostHog's cookie expires after a year. We keep your place on the waitlist or the
              beta list until you ask us to remove it, or until we close that list.
            </p>
          </Section>

          <Section title="Your choices">
            <ul>
              <li>
                Change your answer at any time with <ConsentLink /> in the footer. Saying no stops
                PostHog and deletes its cookie.
              </li>
              <li>
                In the app, change your answer at any time in Settings › Privacy, with the Crash
                reports and Usage counts switches. With usage counts off, the app shows no surveys
                and agents cannot send feedback.
              </li>
              <li>
                Set <code>DO_NOT_TRACK=1</code> or <code>ARAKUN_TELEMETRY=0</code> to turn both off
                and block all feedback. The app then does not ask.
              </li>
              <li>
                Delete <code>telemetry-id</code> to start again with a new id.
              </li>
              <li>
                Ask to see what we hold about you, to delete it or correct it, or to leave the
                waitlist or the beta list, with the form below or at {mail}. For the app's reports,
                give us the id in <code>telemetry-id</code>, so we can find them.
              </li>
              <li>
                If you are in the EU or the UK, you can also complain to your data protection
                authority.
              </li>
            </ul>
            <InlineContact
              actions={[{ label: 'Make a data request', topic: 'privacy' }]}
              id={REQUEST_ID}
              lead="See, delete or correct what we hold about you, or leave a list. A person answers within a month."
              title="Your data, your call"
            />
          </Section>

          <p className="updated">Last updated {updated}.</p>
        </article>
      </div>
    </>
  )
}

// A button where PostHog is on, so the sentence works as the control it describes.
function ConsentLink() {
  const { available } = useAnalytics()
  if (!available) {
    return <>"Cookies"</>
  }
  return (
    <button className="inline" onClick={reopenConsent} type="button">
      Cookies
    </button>
  )
}
