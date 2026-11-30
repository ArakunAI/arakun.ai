import { createFileRoute } from '@tanstack/react-router'
import type { FormEvent } from 'react'
import { useEffect, useId, useState } from 'react'
import { LiveDot } from '#/components/vote/Poll'
import type { PollState } from '#/live'
import { liveEndpoint, useLivePoll } from '#/live'
import voteCss from '#/vote.css?url'

export const Route = createFileRoute('/vote/admin')({
  head: () => ({
    meta: [{ title: 'Live ideas admin · Arakun' }, { name: 'robots', content: 'noindex' }],
    links: [{ rel: 'stylesheet', href: voteCss }],
  }),
  component: Admin,
})

const TOKEN_KEY = 'live-admin-token'
const RESET_ARM_MS = 3000

type Action = 'open' | 'close' | 'reset'

function Admin() {
  const { state, connection } = useLivePoll()
  const [token, setToken] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [resetArmed, setResetArmed] = useState(false)

  useEffect(() => {
    try {
      setToken(localStorage.getItem(TOKEN_KEY) ?? '')
    } catch {
      setToken('')
    }
  }, [])

  useEffect(() => {
    if (!resetArmed) {
      return
    }
    const timer = setTimeout(() => setResetArmed(false), RESET_ARM_MS)
    return () => clearTimeout(timer)
  }, [resetArmed])

  const saveToken = (value: string) => {
    setToken(value)
    try {
      if (value) {
        localStorage.setItem(TOKEN_KEY, value)
      } else {
        localStorage.removeItem(TOKEN_KEY)
      }
    } catch {
      // Storage blocked.
    }
  }

  const act = async (action: Action) => {
    if (action === 'reset' && !resetArmed) {
      setResetArmed(true)
      return
    }
    setResetArmed(false)
    setBusy(action)
    setMessage(null)
    try {
      const response = await fetch(liveEndpoint(`/admin/${action}`), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = (await response.json()) as PollState | { error: string }
      if ('error' in body) {
        setMessage(body.error)
        if (response.status === 401) {
          saveToken('')
        }
      } else {
        setMessage(done(action))
      }
    } catch {
      setMessage('Could not reach the room.')
    } finally {
      setBusy(null)
    }
  }

  const removeIdea = async (ideaId: string) => {
    setBusy(ideaId)
    try {
      await fetch(liveEndpoint('/admin/delete'), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ideaId }),
      })
    } finally {
      setBusy(null)
    }
  }

  if (token === null) {
    return null
  }

  const ideas = state?.ideas ?? []

  return (
    <div className="vote vote-admin">
      <header className="vote-top">
        <a className="vote-brand" href="/vote">
          <img alt="" height="24" src="/brand/app-icon.svg" width="24" />
          Live admin
        </a>
        <LiveDot connection={connection} />
      </header>

      {token ? (
        <>
          <section className="admin-status">
            <span className="admin-state" data-status={state?.status}>
              {state ? state.status : '…'}
            </span>
            <span>{state?.totalProposals ?? 0} ideas</span>
            <span>{state?.totalUpvotes ?? 0} upvotes</span>
            <span>{pages(state?.online ?? 0)}</span>
          </section>

          <div className="admin-actions">
            <button
              className="admin-btn"
              data-action="open"
              disabled={busy !== null}
              onClick={() => act('open')}
              type="button"
            >
              Open
            </button>
            <button
              className="admin-btn"
              data-action="close"
              disabled={busy !== null}
              onClick={() => act('close')}
              type="button"
            >
              Close
            </button>
            <button
              className="admin-btn"
              data-action="reset"
              data-armed={resetArmed ? '' : undefined}
              disabled={busy !== null}
              onClick={() => act('reset')}
              type="button"
            >
              {resetArmed ? 'Tap again to reset' : 'Reset'}
            </button>
          </div>
          <p className="vote-note" role="status">
            {message ??
              'Open lets people propose & upvote. Close locks the top 3 for live-wall.sh.'}
          </p>

          <ol className="idea-list">
            {ideas.map((idea, index) => (
              <li className="idea-item" data-top={index < 3 ? '' : undefined} key={idea.id}>
                <span className="idea-rank">{index < 3 ? `#${index + 1}` : index + 1}</span>
                <div className="idea-body">
                  <div className="idea-text">{idea.text}</div>
                  <div className="idea-by">
                    {idea.handle} · ▲ {idea.votes}
                  </div>
                </div>
                <button
                  className="idea-del"
                  disabled={busy !== null}
                  onClick={() => removeIdea(idea.id)}
                  type="button"
                >
                  Remove
                </button>
              </li>
            ))}
          </ol>

          <button className="admin-forget" onClick={() => saveToken('')} type="button">
            Forget the token
          </button>
        </>
      ) : (
        <TokenForm onSave={saveToken} />
      )}
    </div>
  )
}

const pages = (n: number) => `${n} ${n === 1 ? 'page' : 'pages'} open`

function done(action: Action) {
  if (action === 'open') {
    return 'Open — taking proposals & upvotes.'
  }
  return action === 'close' ? 'Closed — top 3 locked.' : 'Reset — board cleared.'
}

function TokenForm({ onSave }: { onSave: (token: string) => void }) {
  const id = useId()
  const [value, setValue] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (value.trim()) {
      onSave(value.trim())
    }
  }
  return (
    <form className="admin-token" onSubmit={submit}>
      <label htmlFor={id}>Admin token</label>
      <input
        autoCapitalize="off"
        autoComplete="off"
        id={id}
        onChange={(e) => setValue(e.target.value)}
        type="password"
        value={value}
      />
      <button className="admin-btn" data-action="open" type="submit">
        Save
      </button>
      <p className="vote-note">
        The ADMIN_TOKEN secret of the arakun-live Worker. It stays in this browser.
      </p>
    </form>
  )
}
