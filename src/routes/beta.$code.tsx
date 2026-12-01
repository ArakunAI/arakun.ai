import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import type { FormEvent } from 'react'
import { useEffect, useId, useState } from 'react'
import { joinBeta } from '#/beta'
import type { BetaPlatform, BetaTrackId } from '#/beta-invites'
import { betaPlatforms, betaTracks, findInvite } from '#/beta-invites'
import { GetArakun, StatusPill, step, useVisitorPlatform, Words } from '#/components/ui'
import { site } from '#/site'

export const Route = createFileRoute('/beta/$code')({
  loader: async ({ params }) => {
    const community = await findInvite(params.code)
    if (!community) {
      throw notFound()
    }
    return { community }
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${site.name} betas · ${loaderData?.community.name ?? ''} community` },
      // A link for one community only: kept out of search results and the sitemap, and
      // no Referer header carries the code to the sites it links to.
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: Beta,
})

type State =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'done'; email: string }
  | { kind: 'error'; message: string }

// Messages the server writes for people; anything else is a failure they can't fix.
const SHOWN = /^(?:Enter|This invite)/u

const errorMessage = (error: unknown) =>
  error instanceof Error && SHOWN.test(error.message)
    ? error.message
    : 'That did not work. Try again in a minute.'

function Beta() {
  const { community } = Route.useLoaderData()
  const { code } = Route.useParams()
  const send = useServerFn(joinBeta)
  const visitor = useVisitorPlatform()
  const id = useId()
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [platforms, setPlatforms] = useState<BetaPlatform[]>([])
  const [tracks, setTracks] = useState<BetaTrackId[]>(['app'])

  // Ticks the computer they are on, once it is known. They can untick it.
  useEffect(() => {
    setPlatforms([visitor === 'Linux arm64' ? 'Linux' : visitor])
  }, [visitor])

  const toggle =
    <T,>(set: (update: (current: T[]) => T[]) => void) =>
    (value: T) =>
      set((current) =>
        current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
      )

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '')
    setState({ kind: 'sending' })
    try {
      await send({
        data: {
          code,
          email,
          github: String(form.get('github') ?? ''),
          platforms,
          tracks,
          note: String(form.get('note') ?? ''),
          website: String(form.get('website') ?? ''),
        },
      })
      setState({ kind: 'done', email })
    } catch (error) {
      setState({ kind: 'error', message: errorMessage(error) })
    }
  }

  return (
    <section className="wrap pro-hero beta" data-section="beta">
      <div className="pro-copy">
        <span className="mono-label eyebrow rise">
          {community.name} community · {site.name} betas
        </span>
        <h1 className="display">
          <Words text={`Welcome, ${community.name} community.`} />
        </h1>
        <p className="sub rise" style={step(0, 480)}>
          You are first in line for {site.name} betas: early app builds, and Pro features such as
          cloud machines and teams before anyone else. Tell us where you would test, and we will
          write when a beta is ready for you.
        </p>
      </div>

      <div className="rise" style={step(1, 480)}>
        {state.kind === 'done' ? (
          <div aria-live="polite" className="pro-join" data-done="">
            <StatusPill label="On the beta list" tone="success" />
            <h2>Thanks. You are in.</h2>
            <p>
              We will write to {state.email} when a beta opens. Until then, the free app is ready
              today.
            </p>
            <div className="pro-get">
              <GetArakun platform={visitor} />
            </div>
          </div>
        ) : (
          <form className="pro-join" onSubmit={submit}>
            <div className="beta-fields">
              <label htmlFor={`${id}-email`}>Email address</label>
              <input
                autoComplete="email"
                id={`${id}-email`}
                name="email"
                placeholder="you@example.com"
                required
                type="email"
              />
              <label htmlFor={`${id}-github`}>GitHub username (optional)</label>
              <input
                autoCapitalize="off"
                autoComplete="username"
                id={`${id}-github`}
                maxLength={40}
                name="github"
                placeholder="octocat"
                spellCheck={false}
                type="text"
              />
            </div>
            <fieldset>
              <legend className="mono-label">Where would you test?</legend>
              <div className="chips">
                {betaPlatforms.map((platform) => (
                  <label className="chip" key={platform}>
                    <input
                      checked={platforms.includes(platform)}
                      onChange={() => toggle(setPlatforms)(platform)}
                      type="checkbox"
                    />
                    <span>{platform}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mono-label">What do you want to try first?</legend>
              <div className="chips">
                {betaTracks.map((option) => (
                  <label className="chip" key={option.id}>
                    <input
                      checked={tracks.includes(option.id)}
                      onChange={() => toggle(setTracks)(option.id)}
                      type="checkbox"
                    />
                    <span>{option.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="beta-fields">
              <label htmlFor={`${id}-note`}>
                What do you build, and with which agents? (optional)
              </label>
              <textarea
                id={`${id}-note`}
                maxLength={500}
                name="note"
                placeholder="A Next.js app with Claude Code and Codex, three agents at a time…"
                rows={3}
              />
            </div>
            {/* Hidden from people and screen readers. A bot that fills it in is ignored. */}
            <input
              aria-hidden="true"
              autoComplete="off"
              className="pro-trap"
              name="website"
              tabIndex={-1}
            />
            <button
              className="btn"
              data-size="lg"
              data-tone="primary"
              disabled={state.kind === 'sending'}
              type="submit"
            >
              {state.kind === 'sending' ? 'Joining…' : 'Join the beta list'}
            </button>
            {state.kind === 'error' ? (
              <p className="err" role="alert">
                {state.message}
              </p>
            ) : null}
            <p className="fine">
              We use your details only to invite you to {site.name} betas, and delete them when you
              ask. See <Link to="/privacy">privacy</Link>.
            </p>
          </form>
        )}
      </div>
    </section>
  )
}
