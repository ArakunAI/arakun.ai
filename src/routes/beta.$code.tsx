import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import type { FormEvent } from 'react'
import { useEffect, useId, useState } from 'react'
import { joinBeta } from '#/beta'
import type { BetaPlatform, BetaTrackId } from '#/beta-invites'
import { betaPlatforms, betaTracks, findInvite } from '#/beta-invites'
import { GetArakun, StatusPill, step, useVisitorPlatform, Words } from '#/components/ui'
import { m } from '#/paraglide/messages'
import { rich } from '#/rich'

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
      { title: m.beta_tab({ community: loaderData?.community.name ?? '' }) },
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

// The server answers in English (src/beta-invites.ts, src/beta.ts). The errors a visitor
// can fix get the page's language; anything else is a failure they can't fix.
const serverErrors: Record<string, () => string> = {
  'Enter a valid email address.': m.pro_error_email,
  'Enter your GitHub username, or leave it empty.': m.beta_error_github,
  'Enter at least one computer you would test on.': m.beta_error_platform,
  'This invite link does not work anymore.': m.beta_error_invite,
}

const errorMessage = (error: unknown) =>
  ((error instanceof Error && serverErrors[error.message]) || m.pro_error)()

const trackNames: Record<BetaTrackId, () => string> = {
  app: m.beta_track_app,
  cloud: m.pro_cloud_name,
  teams: m.beta_track_teams,
  linear: m.pro_linear_name,
}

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
          {m.beta_eyebrow({ community: community.name })}
        </span>
        <h1 className="display">
          <Words text={m.beta_title({ community: community.name })} />
        </h1>
        <p className="sub rise" style={step(0, 480)}>
          {m.beta_lead()}
        </p>
      </div>

      <div className="rise" style={step(1, 480)}>
        {state.kind === 'done' ? (
          <div aria-live="polite" className="pro-join" data-done="">
            <StatusPill label={m.beta_done_pill()} tone="success" />
            <h2>{m.beta_done_title()}</h2>
            <p>{m.beta_done_body({ email: state.email })}</p>
            <div className="pro-get">
              <GetArakun platform={visitor} />
            </div>
          </div>
        ) : (
          <form className="pro-join" onSubmit={submit}>
            <div className="beta-fields">
              <label htmlFor={`${id}-email`}>{m.beta_email()}</label>
              <input
                autoComplete="email"
                id={`${id}-email`}
                name="email"
                placeholder="you@example.com"
                required
                type="email"
              />
              <label htmlFor={`${id}-github`}>{m.beta_github()}</label>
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
              <legend className="mono-label">{m.beta_platforms()}</legend>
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
              <legend className="mono-label">{m.beta_tracks()}</legend>
              <div className="chips">
                {betaTracks.map((option) => (
                  <label className="chip" key={option.id}>
                    <input
                      checked={tracks.includes(option.id)}
                      onChange={() => toggle(setTracks)(option.id)}
                      type="checkbox"
                    />
                    <span>{trackNames[option.id]()}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="beta-fields">
              <label htmlFor={`${id}-note`}>{m.beta_note()}</label>
              <textarea
                id={`${id}-note`}
                maxLength={500}
                name="note"
                placeholder={m.beta_note_placeholder()}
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
              {state.kind === 'sending' ? m.beta_joining() : m.beta_join()}
            </button>
            {state.kind === 'error' ? (
              <p className="err" role="alert">
                {state.message}
              </p>
            ) : null}
            <p className="fine">
              {rich(m.beta_fine(), { link: (text) => <Link to="/privacy">{text}</Link> })}
            </p>
          </form>
        )}
      </div>
    </section>
  )
}
