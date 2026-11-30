import { createFileRoute, Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import type { FormEvent } from 'react'
import { useId, useState } from 'react'
import { track } from '#/analytics'
import { Eyebrow, InstallBand, StatusPill, step, Words } from '#/components/ui'
import { innerPageHead } from '#/seo'
import { pages, site } from '#/site'
import type { ProFeatureId } from '#/waitlist'
import { joinWaitlist, proFeatures } from '#/waitlist'

const page = pages.pro

export const Route = createFileRoute('/pro')({
  head: () => innerPageHead(page),
  component: Pro,
})

/** Each feature in a few steps, so a visitor sees how it works before reading the body. */
const flows: Record<ProFeatureId, string[]> = {
  cloud: ['close the lid', 'prompt from your phone', 'machine wakes', 'agent done', 'sleeps'],
  teams: ['you', 'relay holds no key', 'your team'],
  linear: ['Linear issue', 'assign to Arakun', 'plan posted', 'progress posted'],
  limits: ['more computers', 'more phones', 'more cloud hours'],
}

const free = [
  'Every agent, side by side, each on its own git worktree',
  'The arakun command, the Inbox and the Dynamic Island',
  'The phone remote on your network, over Tailscale or through the relay',
  `The whole app, open source under ${site.license}`,
]

const faq = [
  {
    q: 'What will Pro cost?',
    a: 'We have not set a price yet. People on the waitlist hear it first.',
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
  return (
    <>
      <section className="wrap pro-hero" data-section="pro-hero">
        <div className="ph">
          <div className="rise">
            <Eyebrow label={page.label} num={page.num} />
          </div>
          <h1>
            <Words text={page.title} />
          </h1>
          <p className="rise" style={step(0, 380)}>
            {page.lead}
          </p>
          <div className="rise" style={step(1, 380)}>
            <Waitlist />
          </div>
        </div>
        <Layers />
      </section>

      <section className="wrap section" data-reveal="" data-section="pro-features">
        <div className="stack">
          <Eyebrow label="What Pro adds" num="01" />
          <h2 className="h2">For when one computer is not enough</h2>
        </div>
        <div className="pro-features">
          {proFeatures.map((feature, i) => (
            <article className="pro-feature" key={feature.id}>
              <div className="top">
                <StatusPill label={feature.name} tone="accent" />
                <span className="mono-label">{String(i + 1).padStart(2, '0')}</span>
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
              <ol aria-label={`How ${feature.name} works`} className="flow">
                {flows[feature.id].map((stepText) => (
                  <li key={stepText}>{stepText}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </section>

      <section className="wrap section" data-reveal="" data-section="pro-free">
        <div className="stack">
          <Eyebrow label="Still free" num="02" />
          <h2 className="h2">The app stays free</h2>
          <p className="lead pro-why">
            Pro pays for what runs on our servers. Everything on your own computer stays free and
            open source. Nothing moves behind a paywall.
          </p>
        </div>
        <div className="pro-compare">
          <div className="col">
            <div className="head">
              <span className="mono-label">On your computer</span>
              <StatusPill label="Free" tone="success" />
            </div>
            <ul data-kind="free">
              {free.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <div className="col" data-pro="">
            <div className="head">
              <span className="mono-label">On our servers</span>
              <StatusPill label="Pro" tone="accent" />
            </div>
            <ul data-kind="pro">
              {proFeatures.map((feature) => (
                <li key={feature.id}>
                  <span>
                    <b>{feature.name}.</b> {feature.title}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="wrap section about-split" data-reveal="" data-section="pro-faq">
        <div className="stack">
          <Eyebrow label="Questions" num="03" />
          <h2 className="h2">Before you sign up</h2>
        </div>
        <div className="pro-faq">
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
          <a className="btn" data-tone="secondary" href="#waitlist">
            Join the waitlist
          </a>
        </div>
      </section>

      <InstallBand note="Arakun Pro will run on top of the free app." />
    </>
  )
}

/** Pro sits on our servers, on top of the free app on your computer. */
function Layers() {
  return (
    <div aria-hidden="true" className="pro-layers rise" style={step(2, 380)}>
      <div className="tier" data-pro="">
        <div className="head">
          <span className="mono-label">On our servers</span>
          <StatusPill label="Pro" tone="accent" />
        </div>
        <ul>
          {proFeatures.map((feature) => (
            <li key={feature.id}>{feature.name}</li>
          ))}
        </ul>
      </div>
      <div className="joint">runs on top of</div>
      <div className="tier">
        <div className="head">
          <span className="mono-label">On your computer</span>
          <StatusPill label="Free" tone="success" />
        </div>
        <ul>
          <li>Agents on git worktrees</li>
          <li>arakun command</li>
          <li>Inbox</li>
          <li>Dynamic Island</li>
          <li>Phone remote</li>
        </ul>
        <span className="mono-label foot">Open source · {site.license}</span>
      </div>
    </div>
  )
}

type State =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'done' }
  | { kind: 'error'; message: string }

function Waitlist() {
  const send = useServerFn(joinWaitlist)
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [interests, setInterests] = useState<ProFeatureId[]>([])
  const id = useId()

  const toggle = (feature: ProFeatureId) =>
    setInterests((current) =>
      current.includes(feature) ? current.filter((f) => f !== feature) : [...current, feature]
    )

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setState({ kind: 'sending' })
    try {
      await send({
        data: {
          email: String(form.get('email') ?? ''),
          interests,
          website: String(form.get('website') ?? ''),
        },
      })
      track('waitlist joined', { interests: interests.join(',') || null })
      setState({ kind: 'done' })
    } catch (error) {
      const message =
        error instanceof Error && error.message.startsWith('Enter')
          ? error.message
          : 'That did not work. Try again in a minute.'
      setState({ kind: 'error', message })
    }
  }

  if (state.kind === 'done') {
    return (
      <div aria-live="polite" className="pro-join" data-done="" id="waitlist">
        <StatusPill label="On the list" tone="success" />
        <h2>Thanks. You are on the list.</h2>
        <p>
          We will write when Arakun Pro opens. Until then, the free app does a lot:{' '}
          <Link to="/download">download it</Link>.
        </p>
      </div>
    )
  }

  return (
    <form className="pro-join" id="waitlist" onSubmit={onSubmit}>
      <h2>Join the waitlist</h2>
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
      <fieldset>
        <legend className="mono-label">What do you want most? (optional)</legend>
        <div className="chips">
          {proFeatures.map((feature) => (
            <label className="chip" key={feature.id}>
              <input
                checked={interests.includes(feature.id)}
                onChange={() => toggle(feature.id)}
                type="checkbox"
              />
              <span>{feature.name}</span>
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
