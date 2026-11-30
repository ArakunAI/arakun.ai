import { createFileRoute } from '@tanstack/react-router'
import type { FormEvent } from 'react'
import { useState } from 'react'
import { LiveDot } from '#/components/vote/Poll'
import type { BuiltSite, Idea } from '#/live'
import {
  MAX_HANDLE_LEN,
  MAX_IDEA_LEN,
  MAX_IDEAS_PER_VOTER,
  MAX_UPVOTES_PER_VOTER,
  useLivePoll,
} from '#/live'
import voteCss from '#/vote.css?url'

/**
 * Audience ideas & live upvote board for PostHog Demo Day:
 * propose a site in one line, upvote up to 3 favorites, and when voting closes
 * watch the top 3 get built in parallel — then open the live site on your phone.
 */
export const Route = createFileRoute('/vote/')({
  head: () => ({
    meta: [
      { title: 'Propose & vote · Arakun live' },
      {
        name: 'description',
        content: 'Propose a website in one line and upvote the top 3 to build live in Arakun.',
      },
      { name: 'robots', content: 'noindex' },
    ],
    links: [{ rel: 'stylesheet', href: voteCss }],
  }),
  component: Vote,
})

function Vote() {
  const { state, connection, error, propose, upvote } = useLivePoll()
  const [text, setText] = useState('')
  const [handle, setHandle] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || submitting) {
      return
    }
    setSubmitting(true)
    const ok = await propose(text, handle)
    setSubmitting(false)
    if (ok) {
      setText('')
    }
  }

  const ideas = state?.ideas ?? []
  const top3 = state?.top3 ?? []
  const myUpvotes = new Set(state?.myUpvotes ?? [])
  const remainingVotes = Math.max(0, MAX_UPVOTES_PER_VOTER - myUpvotes.size)
  const canPropose = (state?.myIdeas ?? 0) < MAX_IDEAS_PER_VOTER

  return (
    <div className="vote">
      <header className="vote-top">
        <a aria-label="Arakun home" className="vote-brand" href="/">
          <img alt="" height="24" src="/brand/app-icon.svg" width="24" />
          Arakun
        </a>
        <LiveDot connection={connection} />
      </header>

      {state === null && (
        <p className="vote-note" role="status">
          Connecting to the live room…
        </p>
      )}

      {state !== null && state.status === 'waiting' && (
        <section className="vote-poll">
          <span className="mono-label">PostHog Community Demo Day</span>
          <h1>Propose a website. Top 3 get built live.</h1>
          <p className="vote-note" role="status">
            Proposals open in a moment. Watch Karlo’s screen.
          </p>
        </section>
      )}

      {state !== null && state.status === 'open' && (
        <section className="vote-poll">
          <span className="mono-label">Live · propose &amp; upvote</span>
          <h1>What should three agents build live?</h1>
          <p className="vote-note" role="status">
            Drop a one-line site idea, then upvote up to {MAX_UPVOTES_PER_VOTER} favorites. Top 3
            get built in parallel on one canvas.
          </p>

          <form className="idea-form" onSubmit={onSubmit}>
            <div className="idea-inputs">
              <input
                aria-label="Website idea"
                className="idea-input"
                disabled={!canPropose || submitting}
                maxLength={MAX_IDEA_LEN}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  canPropose
                    ? 'e.g. Kyoto matcha & ceramic tea house'
                    : 'Max proposals reached — upvote below'
                }
                type="text"
                value={text}
              />
              <div className="idea-row">
                <input
                  aria-label="Your handle (optional)"
                  className="idea-handle"
                  disabled={!canPropose || submitting}
                  maxLength={MAX_HANDLE_LEN}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="@handle (optional)"
                  type="text"
                  value={handle}
                />
                <button
                  className="idea-submit"
                  disabled={!canPropose || submitting || text.trim().length < 3}
                  type="submit"
                >
                  {submitting ? 'Sending…' : 'Propose'}
                </button>
              </div>
            </div>
            <div className="idea-meta-bar">
              <span>
                {state.totalProposals} {state.totalProposals === 1 ? 'idea' : 'ideas'} ·{' '}
                {state.totalUpvotes} {state.totalUpvotes === 1 ? 'upvote' : 'upvotes'}
              </span>
              <span>
                {remainingVotes} of {MAX_UPVOTES_PER_VOTER} upvotes left
              </span>
            </div>
            {error ? (
              <p className="vote-error" role="alert">
                {error}
              </p>
            ) : null}
          </form>

          {ideas.length === 0 ? (
            <p className="idea-empty">No ideas yet — be the first to pitch one.</p>
          ) : (
            <ol className="idea-list">
              {ideas.map((idea, index) => (
                <IdeaRow
                  idea={idea}
                  key={idea.id}
                  onUpvote={upvote}
                  rank={index + 1}
                  upvoted={myUpvotes.has(idea.id)}
                />
              ))}
            </ol>
          )}
        </section>
      )}

      {state !== null && state.status === 'closed' && (
        <ClosedSection built={state.built} top3={top3} />
      )}
    </div>
  )
}

function IdeaRow({
  idea,
  rank,
  upvoted,
  onUpvote,
}: {
  idea: Idea
  rank: number
  upvoted: boolean
  onUpvote: (id: string) => void
}) {
  return (
    <li className="idea-item" data-top={rank <= 3 ? '' : undefined}>
      <span className="idea-rank">{rank <= 3 ? `#${rank}` : `${rank}`}</span>
      <div className="idea-body">
        <div className="idea-text">{idea.text}</div>
        <div className="idea-by">{idea.handle}</div>
      </div>
      <button
        aria-label={`Upvote ${idea.text}`}
        aria-pressed={upvoted}
        className="idea-up"
        data-active={upvoted ? '' : undefined}
        onClick={() => onUpvote(idea.id)}
        type="button"
      >
        <span aria-hidden="true">▲</span>
        <span>{idea.votes}</span>
      </button>
    </li>
  )
}

function BuiltCard({ site }: { site: BuiltSite }) {
  const hasPublicUrl = site.url.startsWith('https://')
  return (
    <li className="built-card" data-rank={site.rank}>
      <div className="built-head">
        <span className="top3-rank">#{site.rank}</span>
        {site.elapsedSec ? <span className="built-time">{site.elapsedSec}s</span> : null}
      </div>
      <div className="top3-title">{site.text}</div>
      <div className="top3-foot">
        <span>{site.handle}</span>
        {hasPublicUrl ? (
          <a className="built-link" href={site.url} rel="noopener noreferrer" target="_blank">
            Open live site →
          </a>
        ) : (
          <span className="built-local">Live on Karlo’s screen</span>
        )}
      </div>
    </li>
  )
}

function ClosedSection({
  built,
  top3,
}: {
  built: ReturnType<typeof useLivePoll>['state'] extends infer S
    ? S extends { built: infer B }
      ? B
      : never
    : never
  top3: Idea[]
}) {
  return (
    <section className="vote-result">
      <span className="mono-label">
        {built ? 'Built live in parallel' : 'Voting closed · building now'}
      </span>
      <h1>{built ? `3 sites built in ${built.elapsedSec}s.` : 'Top 3 building on one canvas.'}</h1>
      <p className="vote-note" role="status">
        {built
          ? '$0 on images · 0 critical QA issues · Claude Sonnet 5.5'
          : 'Three parallel Claude sessions are designing moodboards and full sites right now. Links appear here the moment they land.'}
      </p>
      {built ? (
        <ol className="built-grid">
          {built.sites.map((site) => (
            <BuiltCard key={`${site.rank}-${site.text}`} site={site} />
          ))}
        </ol>
      ) : (
        <ol className="top3-grid">
          {top3.map((idea, idx) => (
            <li className="top3-card" data-rank={idx + 1} key={idea.id}>
              <span className="top3-rank">#{idx + 1}</span>
              <div className="top3-title">{idea.text}</div>
              <div className="top3-foot">
                <span>{idea.handle}</span>
                <span>▲ {idea.votes}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
