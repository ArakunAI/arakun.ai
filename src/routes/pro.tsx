import { createFileRoute, Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import type { FormEvent } from 'react'
import { useId, useState } from 'react'
import { track } from '#/analytics'
import { InlineContact } from '#/components/contact'
import { LidScene, LinearScene, TeamScene } from '#/components/pro-scenes'
import { GetArakun, StatusPill, step, useVisitorPlatform, Words } from '#/components/ui'
import { innerPageHead } from '#/seo'
import { pages, site } from '#/site'
import type { ProFeatureId } from '#/waitlist'
import { joinWaitlist, proFeatures, saveUseCase } from '#/waitlist'

const page = pages.pro

export const Route = createFileRoute('/pro')({
  head: () => innerPageHead(page),
  component: Pro,
})

// The benefit first: pages.pro.title stays the name in titles and metadata.
const HEADLINE = 'Your agents keep working after you close the lid.'
const SUB =
  'Start a task on a cloud machine, close your laptop and follow along from your phone. Pro adds cloud machines, teams and Linear delegation on top of the free app.'
const PRICE_NOTE =
  'No price yet. Waitlist members get early access for free and hear the price first.'

const feature = (id: ProFeatureId) => proFeatures.find((f) => f.id === id) ?? proFeatures[0]

const free = [
  'Every agent side by side, each on its own git worktree',
  'The arakun command, the Inbox and the Dynamic Island',
  'The phone remote on your network, over Tailscale or through the relay',
  `The whole app, open source under ${site.license}`,
]

const faq = [
  {
    q: 'What will Pro cost?',
    a: 'We have not set a price yet. Waitlist members get early access for free and hear the price first.',
  },
  {
    q: 'Does the free app lose anything?',
    a: 'No. Pro pays for what runs on our servers. Everything that runs on your own computer stays free and open source.',
  },
  {
    q: 'Do I need Pro to use my phone?',
    a: 'No. The phone remote is free, on your network, over Tailscale or through the relay. Pro adds room for more computers and phones.',
  },
  {
    q: 'Can you read my team’s messages?',
    a: 'No. Team channels are end to end encrypted. Our server stores and forwards them, and never holds a key that opens them.',
  },
]

function Pro() {
  const join = useJoin()
  const teams = feature('teams')
  const linear = feature('linear')
  const limits = feature('limits')
  return (
    <>
      <section className="wrap pro-hero" data-section="pro-hero">
        <div className="pro-copy">
          <span className="mono-label eyebrow rise">{site.name} Pro · Waitlist</span>
          <h1 className="display">
            <Words text={HEADLINE} />
          </h1>
          <p className="sub rise" style={step(0, 480)}>
            {SUB}
          </p>
          <div className="rise" style={step(1, 480)}>
            <Waitlist join={join} main />
          </div>
        </div>
        <div className="pro-scene rise" style={step(2, 480)}>
          <LidScene />
        </div>
      </section>

      <section className="wrap section split" data-reveal="" data-section="pro-teams">
        <div className="stack">
          <span className="mono-label eyebrow">{teams.name}</span>
          <h2 className="h2">{teams.title}.</h2>
          <p className="lead">{teams.body}</p>
        </div>
        <TeamScene />
      </section>

      <section className="wrap section split flip" data-reveal="" data-section="pro-linear">
        <div className="stack">
          <span className="mono-label eyebrow">{linear.name}</span>
          <h2 className="h2">{linear.title}.</h2>
          <p className="lead">{linear.body}</p>
        </div>
        <LinearScene />
      </section>

      <section className="wrap pro-limits" data-reveal="" data-section="pro-limits">
        <StatusPill label={limits.name} tone="accent" />
        <p>
          Pro also raises the limits: {limits.body.charAt(0).toLowerCase()}
          {limits.body.slice(1)}
        </p>
      </section>

      <section className="wrap section pro-free" data-reveal="" data-section="pro-free">
        <div className="stack">
          <span className="mono-label eyebrow">Still free</span>
          <h2 className="h2">The app stays free.</h2>
          <p className="lead">
            Pro pays for what runs on our servers. Everything on your own computer stays free and
            open source. Nothing moves behind a paywall.
          </p>
          <Link className="go" to="/download">
            Download the free app
          </Link>
        </div>
        <ul className="pro-free-list">
          {free.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <section className="wrap section split pro-faq" data-reveal="" data-section="pro-faq">
        <div className="stack">
          <span className="mono-label eyebrow">Questions</span>
          <h2 className="h2">Before you sign up.</h2>
        </div>
        <div className="pro-faq-list">
          {faq.map((item) => (
            <details
              key={item.q}
              onToggle={(event) => {
                if (event.currentTarget.open) {
                  track('faq opened', { question: item.q })
                }
              }}
            >
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="wrap section pro-end" data-reveal="" data-section="pro-join">
        <div className="stack">
          <span className="mono-label eyebrow">Get in early</span>
          <h2 className="h2">Be first on a cloud machine.</h2>
          <p className="lead">{PRICE_NOTE}</p>
        </div>
        <Waitlist join={join} />
      </section>

      <div className="wrap">
        <InlineContact
          actions={[{ label: 'Talk to sales', topic: 'sales' }]}
          lead="A team, a commercial license or something else: write to us, and a person answers."
          title="Rather talk first?"
        />
      </div>
    </>
  )
}

type State =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'done'; email: string }
  | { kind: 'error'; message: string }

/** One signup for the page: both forms share it, so joining in one fills in the other. */
function useJoin() {
  const send = useServerFn(joinWaitlist)
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [interests, setInterests] = useState<ProFeatureId[]>([])

  const toggle = (id: ProFeatureId) =>
    setInterests((current) =>
      current.includes(id) ? current.filter((f) => f !== id) : [...current, id]
    )

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '')
    setState({ kind: 'sending' })
    try {
      await send({ data: { email, interests, website: String(form.get('website') ?? '') } })
      track('waitlist joined', { interests: interests.join(',') || null })
      setState({ kind: 'done', email })
    } catch (error) {
      setState({ kind: 'error', message: errorMessage(error) })
    }
  }

  return { state, interests, toggle, submit }
}

type Join = ReturnType<typeof useJoin>

const errorMessage = (error: unknown) =>
  error instanceof Error && error.message.startsWith('Enter')
    ? error.message
    : 'That did not work. Try again in a minute.'

function Waitlist({ join, main = false }: { join: Join; main?: boolean }) {
  const id = useId()
  const { state, interests, toggle, submit } = join

  if (state.kind === 'done') {
    return <Joined email={state.email} main={main} />
  }

  return (
    <form className="pro-join" id={main ? 'waitlist' : undefined} onSubmit={submit}>
      <div className="row">
        <label className="sr-only" htmlFor={`${id}-email`}>
          Email address
        </label>
        <input
          autoComplete="email"
          id={`${id}-email`}
          name="email"
          placeholder="you@example.com"
          required
          type="email"
        />
        <button
          className="btn"
          data-size="lg"
          data-tone="primary"
          disabled={state.kind === 'sending'}
          type="submit"
        >
          {state.kind === 'sending' ? 'Joining…' : 'Join the waitlist'}
        </button>
      </div>
      {/* Hidden from people and screen readers. A bot that fills it in is ignored. */}
      <input
        aria-hidden="true"
        autoComplete="off"
        className="pro-trap"
        name="website"
        tabIndex={-1}
      />
      {main ? <p className="pro-perk">{PRICE_NOTE}</p> : null}
      <fieldset>
        <legend className="mono-label">What do you want most? (optional)</legend>
        <div className="chips">
          {proFeatures.map((f) => (
            <label className="chip" key={f.id}>
              <input
                checked={interests.includes(f.id)}
                onChange={() => toggle(f.id)}
                type="checkbox"
              />
              <span>{f.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {state.kind === 'error' ? (
        <p className="err" role="alert">
          {state.message}
        </p>
      ) : null}
      <p className="fine">
        We use your address only to tell you about Arakun Pro, and delete it when you ask. See{' '}
        <Link to="/privacy">privacy</Link>.
      </p>
    </form>
  )
}

type Answer =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'error'; message: string }

/** After joining: thanks, the free app for today, and one question that can be skipped. */
function Joined({ email, main }: { email: string; main: boolean }) {
  const send = useServerFn(saveUseCase)
  const platform = useVisitorPlatform()
  const [answer, setAnswer] = useState<Answer>({ kind: 'idle' })
  const id = useId()

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setAnswer({ kind: 'sending' })
    try {
      await send({
        data: {
          email,
          useCase: String(form.get('useCase') ?? ''),
          website: String(form.get('website') ?? ''),
        },
      })
      setAnswer({ kind: 'sent' })
    } catch (error) {
      setAnswer({ kind: 'error', message: errorMessage(error) })
    }
  }

  return (
    <div aria-live="polite" className="pro-join" data-done="" id={main ? 'waitlist' : undefined}>
      <StatusPill label="On the list" tone="success" />
      <h2>Thanks. You are on the list.</h2>
      <p>We will write when early access opens. Until then, the free app does a lot.</p>
      <div className="pro-get">
        <GetArakun platform={platform} />
      </div>
      {/* Only the hero asks, so the question shows once on the page. */}
      {main && answer.kind === 'sent' ? (
        <p className="pro-thanks">Thanks, that helps us decide what to build first.</p>
      ) : null}
      {main && answer.kind !== 'sent' ? (
        <form className="pro-ask" onSubmit={onSubmit}>
          <label htmlFor={`${id}-use`}>What would you use Pro for? (optional)</label>
          <textarea
            id={`${id}-use`}
            maxLength={500}
            name="useCase"
            placeholder="Long refactors overnight, a team of four on one repo…"
            required
            rows={2}
          />
          <input
            aria-hidden="true"
            autoComplete="off"
            className="pro-trap"
            name="website"
            tabIndex={-1}
          />
          <button
            className="btn"
            data-tone="secondary"
            disabled={answer.kind === 'sending'}
            type="submit"
          >
            {answer.kind === 'sending' ? 'Sending…' : 'Send'}
          </button>
          {answer.kind === 'error' ? (
            <p className="err" role="alert">
              {answer.message}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  )
}
