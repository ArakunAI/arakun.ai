import { createFileRoute, Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import type { FormEvent } from 'react'
import { useId, useState } from 'react'
import { track } from '#/analytics'
import { InlineContact } from '#/components/contact'
import { LidScene, LinearScene, TeamScene } from '#/components/pro-scenes'
import { GetArakun, StatusPill, step, useVisitorPlatform, Words } from '#/components/ui'
import { localPage } from '#/page-text'
import { m } from '#/paraglide/messages'
import { rich } from '#/rich'
import { innerPageHead } from '#/seo'
import { site } from '#/site'
import type { ProFeatureId } from '#/waitlist'
import { joinWaitlist, proFeatures, saveUseCase } from '#/waitlist'

export const Route = createFileRoute('/pro')({
  head: () => innerPageHead(localPage('pro')),
  component: Pro,
})

const feature = (id: ProFeatureId) => proFeatures.find((f) => f.id === id) ?? proFeatures[0]

// Message functions, called at render in the page's language.
const free = [
  m.pro_free_agents,
  m.pro_free_command,
  m.pro_free_phone,
  () => m.pro_free_source({ license: site.license }),
]

const faq = [
  { q: m.pro_faq_cost_q, a: m.pro_faq_cost_a },
  { q: m.pro_faq_free_q, a: m.pro_faq_free_a },
  { q: m.pro_faq_phone_q, a: m.pro_faq_phone_a },
  { q: m.pro_faq_read_q, a: m.pro_faq_read_a },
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
          <span className="mono-label eyebrow rise">{m.pro_eyebrow()}</span>
          <h1 className="display">
            {/* The benefit first: page_pro_title stays the name in titles and metadata. */}
            <Words text={m.pro_headline()} />
          </h1>
          <p className="sub rise" style={step(0, 480)}>
            {m.pro_sub()}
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
        <p>{m.pro_limits_text()}</p>
      </section>

      <section className="wrap section pro-free" data-reveal="" data-section="pro-free">
        <div className="stack">
          <span className="mono-label eyebrow">{m.pro_free_eyebrow()}</span>
          <h2 className="h2">{m.pro_free_title()}</h2>
          <p className="lead">{m.pro_free_lead()}</p>
          <Link className="go" to="/download">
            {m.pro_free_link()}
          </Link>
        </div>
        <ul className="pro-free-list">
          {free.map((line) => (
            <li key={line()}>{line()}</li>
          ))}
        </ul>
      </section>

      <section className="wrap section split pro-faq" data-reveal="" data-section="pro-faq">
        <div className="stack">
          <span className="mono-label eyebrow">{m.pro_faq_eyebrow()}</span>
          <h2 className="h2">{m.pro_faq_title()}</h2>
        </div>
        <div className="pro-faq-list">
          {faq.map((item) => (
            <details
              key={item.q()}
              onToggle={(event) => {
                if (event.currentTarget.open) {
                  // In English on every page, so one question is one value in PostHog.
                  track('faq opened', { question: item.q({}, { locale: 'en' }) })
                }
              }}
            >
              <summary>{item.q()}</summary>
              <p>{item.a()}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="wrap section pro-end" data-reveal="" data-section="pro-join">
        <div className="stack">
          <span className="mono-label eyebrow">{m.pro_join_eyebrow()}</span>
          <h2 className="h2">{m.pro_join_title()}</h2>
          <p className="lead">{m.pro_price_note()}</p>
        </div>
        <Waitlist join={join} />
      </section>

      <div className="wrap">
        <InlineContact
          actions={[{ label: m.pro_talk_action(), topic: 'sales' }]}
          lead={m.pro_talk_lead()}
          title={m.pro_talk_title()}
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

// The server answers in English (src/waitlist.ts). The errors it explains get the page's language.
const serverErrors: Record<string, () => string> = {
  'Enter a valid email address.': m.pro_error_email,
  'Enter an answer, or skip the question.': m.pro_error_answer,
}

const errorMessage = (error: unknown) =>
  ((error instanceof Error && serverErrors[error.message]) || m.pro_error)()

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
          {m.pro_email()}
        </label>
        <input
          autoComplete="email"
          id={`${id}-email`}
          name="email"
          placeholder={m.pro_email_placeholder()}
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
          {state.kind === 'sending' ? m.pro_joining() : m.pro_join()}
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
      {main ? <p className="pro-perk">{m.pro_price_note()}</p> : null}
      <fieldset>
        <legend className="mono-label">{m.pro_interests()}</legend>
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
        {rich(m.pro_fine_print(), { link: (text) => <Link to="/privacy">{text}</Link> })}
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
      <StatusPill label={m.pro_on_list()} tone="success" />
      <h2>{m.pro_joined_title()}</h2>
      <p>{m.pro_joined_text()}</p>
      <div className="pro-get">
        <GetArakun platform={platform} />
      </div>
      {/* Only the hero asks, so the question shows once on the page. */}
      {main && answer.kind === 'sent' ? <p className="pro-thanks">{m.pro_use_thanks()}</p> : null}
      {main && answer.kind !== 'sent' ? (
        <form className="pro-ask" onSubmit={onSubmit}>
          <label htmlFor={`${id}-use`}>{m.pro_use_label()}</label>
          <textarea
            id={`${id}-use`}
            maxLength={500}
            name="useCase"
            placeholder={m.pro_use_placeholder()}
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
            {answer.kind === 'sending' ? m.pro_sending() : m.pro_send()}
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
