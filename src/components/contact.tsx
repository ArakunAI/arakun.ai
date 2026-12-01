import { Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import type { Variants } from 'motion/react'
import { AnimatePresence, domAnimation, LazyMotion, m } from 'motion/react'
import type { FormEvent, ReactNode, RefObject } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { track, useAnalyticsId } from '#/analytics'
import { authors } from '#/blog-data'
import type {
  DataAreaId,
  Destination,
  FounderId,
  PlatformId,
  RequestKind,
  TopicId,
} from '#/contact'
import {
  areaIdsFor,
  areasFor,
  contactErrors,
  destinationOf,
  fallbackAddress,
  founderOf,
  founders,
  isDataId,
  isEmail,
  listedTopics,
  MAX_MESSAGE,
  messageRequired,
  platforms,
  requestKinds,
  routeLabel,
  topicOf,
} from '#/contact'
import { sendContact } from '#/contact-send'
import { docPath } from '#/docs-data'
import { site } from '#/site'
import { burst } from './Celebrate'
import { RaccoonSpot } from './raccoon-art'
import { SiteLink } from './site-link'
import { StatusPill, step, useVisitorPlatform, Words } from './ui'

/**
 * The contact form: one question at a time. The first answer, the topic, decides the
 * questions after it and where the message goes (src/contact.ts). A letter picks an
 * answer, Enter moves on, and Back keeps what was typed.
 */

type StepId = 'topic' | 'founder' | 'kind' | 'areas' | 'ids' | 'message' | 'platform' | 'contact'
type ChoiceStep = 'topic' | 'founder' | 'kind' | 'platform'

interface Draft {
  /** The data areas a data request is about. */
  areas: DataAreaId[]
  company: string
  email: string
  founder: FounderId | null
  /** What a data request asks us to do. */
  kind: RequestKind | null
  message: string
  name: string
  /** The docs page the form sits on, for a docs report. */
  page: string
  platform: PlatformId | null
  telemetryId: string
  topic: TopicId | null
  /** The release a bug report from the changelog is about. */
  version: string
}

type Status =
  | { kind: 'editing' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'error'; message: string | null }

const EMPTY: Draft = {
  areas: [],
  company: '',
  email: '',
  founder: null,
  kind: null,
  message: '',
  name: '',
  page: '',
  platform: null,
  telemetryId: '',
  topic: null,
  version: '',
}

const KEYS = ['A', 'B', 'C', 'D', 'E', 'F']

/** Site analytics and app reports are found by an id, which a step of its own asks for. */
const needsIds = (areas: DataAreaId[]) => areas.includes('analytics') || areas.includes('app')

/**
 * The questions for a draft, in order. Before a topic is picked, help's stand in. A form
 * set in another page (`embedded`) has its topic already, so it never asks for one.
 */
function stepsFor(draft: Draft, embedded: boolean): StepId[] {
  const { id, to, platform } = topicOf(draft.topic ?? 'help')
  const request: StepId[] =
    id === 'privacy' ? ['kind', 'areas', ...(needsIds(draft.areas) ? (['ids'] as const) : [])] : []
  return [
    ...(embedded ? [] : (['topic'] as const)),
    ...(to === 'founder' ? (['founder'] as const) : []),
    ...request,
    'message',
    ...(platform ? (['platform'] as const) : []),
    'contact',
  ]
}

/** Where the form starts: after the questions its address or its page already answers. */
function startOf(draft: Draft, embedded: boolean): number {
  if (!draft.topic) {
    return 0
  }
  // The first question left: a founder a link to the page named is answered already.
  const first = stepsFor(draft, embedded).findIndex(
    (id) => id !== 'topic' && !(id === 'founder' && draft.founder)
  )
  return Math.max(0, first)
}

/** A step whose answers a letter picks: the choices, and the data areas it ticks. */
const byLetter = (stepId: StepId) => isChoice(stepId) || stepId === 'areas'

/** The answer a letter stands for on a step, if there is one. */
function letterAnswer(stepId: StepId, draft: Draft, letter: number): string | null {
  if (stepId === 'areas') {
    return areasFor(draft.kind)[letter]?.id ?? null
  }
  return isChoice(stepId) ? (choiceSteps[stepId].options[letter]?.id ?? null) : null
}

const isChoice = (stepId: StepId): stepId is ChoiceStep =>
  stepId === 'topic' || stepId === 'founder' || stepId === 'kind' || stepId === 'platform'

const nameOf = (founder: FounderId | null) => (founder ? founderOf(founder).name : 'us')

/** What the message box asks, per topic. */
const asks: Record<
  Exclude<TopicId, 'founder'>,
  { question: string; hint: string; placeholder: string }
> = {
  help: {
    question: 'What do you need help with?',
    hint: 'Say what you tried and what happened. An error message helps most.',
    placeholder: 'When I start a Codex session, the pane stays empty…',
  },
  bug: {
    question: 'What went wrong?',
    hint: 'What did you do, what happened, and what did you expect? Leave out keys and passwords.',
    placeholder: 'I opened a second worktree, and the diff showed the first one…',
  },
  feature: {
    question: 'What should Arakun do?',
    hint: 'Tell us what it would help you with. A real example helps us most.',
    placeholder: 'Let me pin a session, so it stays at the top…',
  },
  docs: {
    question: 'What is wrong on this page?',
    hint: 'Quote the sentence or the step, and say what happened when you followed it.',
    placeholder: 'The second step says to open Settings, but…',
  },
  sales: {
    question: 'What would you like to talk about?',
    hint: 'A team, Pro, a commercial license or working together: tell us what you have in mind.',
    placeholder: 'We are a team of twelve, and…',
  },
  privacy: {
    question: 'Anything else we should know?',
    hint: 'You can leave it empty.',
    placeholder: 'I joined the waitlist with another address too…',
  },
}

/** What the message box asks on a correction, where the message is the request. */
const correction = {
  question: 'What should we correct?',
  hint: 'Say what is wrong and what it should be.',
  placeholder: 'My GitHub username on the beta list should be…',
}

function askFor(draft: Draft) {
  if (draft.topic === 'founder') {
    const name = nameOf(draft.founder)
    return {
      question: `What would you like to tell ${name}?`,
      hint: `It goes straight to ${name}’s inbox.`,
      placeholder: `Hi ${name},…`,
    }
  }
  if (draft.topic === 'privacy' && draft.kind === 'correct') {
    return correction
  }
  const ask = asks[draft.topic ?? 'help']
  // A bug report from the changelog says which release it is about.
  return draft.topic === 'bug' && draft.version
    ? { ...ask, hint: `In v${draft.version}. ${ask.hint}` }
    : ask
}

/** What each founder looks after, from their bios on the about page. */
const founderHints: Record<FounderId, string> = {
  'karlo-aldrete': 'Where Arakun goes next, and the people who use it.',
  'rik-visser': 'The Rust app, the website and the docs.',
}

const kindHints: Record<RequestKind, string> = {
  see: 'We send you a copy of what we hold, by email.',
  delete: 'We delete it and tell you once it is gone.',
  correct: 'Tell us what is wrong, and we fix it.',
  leave: 'Off the Pro waitlist or the beta list.',
}

interface Option {
  hint?: string
  id: string
  label: string
  media?: ReactNode
  note?: string
}

const choiceSteps: Record<ChoiceStep, { question: string; options: Option[] }> = {
  topic: {
    question: 'What is it about?',
    options: listedTopics.map((t) => ({
      id: t.id,
      label: t.label,
      hint: t.hint,
      note: routeLabel(t),
    })),
  },
  founder: {
    question: 'Who would you like to write to?',
    options: founders.map((founder) => {
      const author = authors[founder.id]
      return {
        id: founder.id,
        label: author.name,
        hint: founderHints[founder.id],
        note: author.role,
        media: (
          <span aria-hidden="true" className="avatar">
            <img alt="" height={96} src={author.avatar} width={96} />
          </span>
        ),
      }
    }),
  },
  kind: {
    question: 'What would you like us to do?',
    options: requestKinds.map((kind) => ({
      id: kind.id,
      label: kind.label,
      hint: kindHints[kind.id],
    })),
  },
  platform: {
    question: 'Which system do you run Arakun on?',
    options: platforms.map((p) => ({ id: p.id, label: p.label })),
  },
}

function answerOf(stepId: ChoiceStep, draft: Draft): string | null {
  return { topic: draft.topic, founder: draft.founder, kind: draft.kind, platform: draft.platform }[
    stepId
  ]
}

function answer(stepId: ChoiceStep, value: string, draft: Draft): Partial<Draft> {
  if (stepId === 'topic') {
    return { topic: value as TopicId }
  }
  if (stepId === 'kind') {
    // Leaving a list names only the lists: other areas picked before fall away.
    const allowed = areaIdsFor(value as RequestKind)
    return { kind: value as RequestKind, areas: draft.areas.filter((id) => allowed.includes(id)) }
  }
  return stepId === 'founder' ? { founder: value as FounderId } : { platform: value as PlatformId }
}

function messageProblem(draft: Draft): string | null {
  const { length } = draft.message.trim()
  if (length === 0 && messageRequired(draft.topic, draft.kind)) {
    return contactErrors.message
  }
  return length > MAX_MESSAGE ? contactErrors.long : null
}

/** What is missing before the visitor can move on from a step, if anything. */
function problemWith(stepId: StepId, draft: Draft): string | null {
  if (isChoice(stepId)) {
    if (answerOf(stepId, draft)) {
      return null
    }
    return stepId === 'platform' ? 'Pick one, or “Not installed yet”.' : contactErrors[stepId]
  }
  if (stepId === 'areas') {
    if (draft.areas.length > 0) {
      return null
    }
    return draft.kind === 'leave' ? 'Pick the lists to leave.' : contactErrors.areas
  }
  if (stepId === 'ids') {
    const id = draft.telemetryId.trim()
    return !id || isDataId(id) ? null : contactErrors.id
  }
  if (stepId === 'message') {
    return messageProblem(draft)
  }
  const email = draft.email.trim().toLowerCase()
  if (!email && topicOf(draft.topic ?? 'help').email === 'optional') {
    return null
  }
  return isEmail(email) ? null : contactErrors.email
}

const SHOWN = new Set<string>([
  contactErrors.topic,
  contactErrors.founder,
  contactErrors.message,
  contactErrors.long,
  contactErrors.email,
  contactErrors.kind,
  contactErrors.areas,
  contactErrors.id,
  contactErrors.busy,
])

/** A refusal the visitor can act on, as the server wrote it; null for a failure. */
const shownError = (error: unknown) =>
  error instanceof Error && SHOWN.has(error.message) ? error.message : null

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Letters pick an answer from anywhere on the page, unless the visitor is typing. With a
 * `scope`, as for a form set in another page, only while focus is in it: a reader of that
 * page presses letters for other things.
 */
function useLetterKeys(
  enabled: boolean,
  onLetter: (index: number) => void,
  scope: RefObject<HTMLElement | null> | null = null
) {
  const latest = useRef(onLetter)
  latest.current = onLetter
  useEffect(() => {
    if (!enabled) {
      return
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, dialog, [contenteditable="true"]')) {
        return
      }
      if (scope && !scope.current?.contains(document.activeElement)) {
        return
      }
      const index = KEYS.indexOf(event.key.toUpperCase())
      if (index !== -1) {
        event.preventDefault()
        latest.current(index)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [enabled, scope])
}

export interface ContactFormProps {
  /** Set in another page, on its topic: the form does not ask for one. */
  embedded?: boolean
  founder?: FounderId
  /** The docs page the form sits on, for a docs report. */
  page?: string
  topic?: TopicId
  /** The release a bug report is about. */
  version?: string
}

export function ContactForm({
  topic,
  founder,
  embedded = false,
  page = '',
  version = '',
}: ContactFormProps) {
  const send = useServerFn(sendContact)
  const analyticsId = useAnalyticsId()
  const [initial] = useState<Draft>(() => ({
    ...EMPTY,
    topic: topic ?? null,
    founder: founder ?? null,
    page,
    version,
  }))
  const [draft, setDraft] = useState<Draft>(initial)
  const [at, setAt] = useState(() => startOf(initial, embedded))
  const [status, setStatus] = useState<Status>({ kind: 'editing' })
  const [problem, setProblem] = useState<string | null>(null)
  const [flash, setFlash] = useState<Flash | null>(null)
  const [move, setMove] = useState<Move>({ way: 1, quick: false, still: false })
  const cardRef = useRef<HTMLFormElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const stepRef = useRef<HTMLDivElement>(null)
  // Focus follows the visitor's moves, never the first load, so the page does not jump.
  const moved = useRef<boolean>(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useGlideHeight(cardRef, bodyRef)

  const steps = stepsFor(draft, embedded)
  const index = Math.min(at, steps.length - 1)
  const stepId = steps[index] ?? 'topic'
  const last = index === steps.length - 1
  const sending = status.kind === 'sending'
  const sent = status.kind === 'sent'

  /** Sets which way the next step slides, before the change that brings it. */
  const aim = (way: Way, quick = false) => {
    moved.current = true
    setMove({ way, quick, still: reducedMotion() })
  }

  // Relative, so a click on a step that is already sliding away still lands right.
  const go = (way: Way, quick = false) => {
    setProblem(null)
    aim(way, quick)
    setAt((current) => Math.max(0, current + way))
  }

  const update = (change: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...change }))
    setProblem(null)
    setStatus((current) => (current.kind === 'error' ? { kind: 'editing' } : current))
  }

  /** Records a picked answer, flashes it so the visitor sees which, then moves on. */
  const pick = (from: ChoiceStep, value: string, key = false) => {
    if (from === 'topic') {
      track('contact topic chosen', { topic: value })
    }
    update(answer(from, value, draft))
    setFlash({ id: value, key })
    clearTimeout(timer.current)
    timer.current = setTimeout(
      () => {
        setFlash(null)
        go(1, true)
      },
      reducedMotion() ? 0 : 260
    )
  }

  useEffect(() => () => clearTimeout(timer.current), [])

  useLetterKeys(
    byLetter(stepId) && !sent,
    (letter) => {
      const id = letterAnswer(stepId, draft, letter)
      if (id === null) {
        return
      }
      if (stepId === 'areas') {
        update({ areas: toggled(draft.areas, id as DataAreaId) })
      } else if (isChoice(stepId)) {
        pick(stepId, id, true)
      }
    },
    embedded ? cardRef : null
  )

  /**
   * A new question, or the result, takes focus once it is in, so a keyboard or a screen
   * reader follows. The result also throws a burst from the raccoon.
   */
  const onEnter = (frame: HTMLElement) => {
    if (!moved.current) {
      return
    }
    frame.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true })
    // A shorter step can leave the card's top above the window, as on a phone: bring it back.
    const card = cardRef.current
    if (card && card.getBoundingClientRect().top < 0) {
      card.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' })
    }
    const raccoon = frame.querySelector<HTMLElement>('.ct-rk')
    if (raccoon) {
      burst(raccoon, 28)
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending || sent) {
      return
    }
    const missing = problemWith(stepId, draft)
    if (missing) {
      setProblem(missing)
      const field = stepRef.current?.querySelector<HTMLElement>('[data-focus]')
      field?.focus()
      nudge(field?.closest<HTMLElement>('.ct-field, .ct-choices'))
      return
    }
    if (!last) {
      go(1)
      return
    }
    const website = String(new FormData(event.currentTarget).get('website') ?? '')
    setStatus({ kind: 'sending' })
    try {
      await send({ data: { ...draft, analyticsId: analyticsId ?? '', website } })
      track('contact sent', { topic: draft.topic })
      aim(1)
      setStatus({ kind: 'sent' })
    } catch (error) {
      setStatus({ kind: 'error', message: shownError(error) })
    }
  }

  // A form set in a page starts again on its own topic; the contact page starts at the top.
  const restart = () => {
    const fresh = embedded ? initial : EMPTY
    setDraft(fresh)
    setStatus({ kind: 'editing' })
    setProblem(null)
    aim(-1)
    setAt(startOf(fresh, embedded))
  }

  return (
    <LazyMotion features={domAnimation} strict>
      <form
        className="ct"
        data-section="contact-form"
        data-state={status.kind}
        noValidate
        onSubmit={onSubmit}
        ref={cardRef}
      >
        <Progress index={index} state={status.kind} total={steps.length} />
        <div className="ct-body" ref={bodyRef}>
          {/* The step leaves before the next one comes in; the first load only rises. */}
          <AnimatePresence custom={move} initial={false} mode="wait">
            <StepFrame
              box={stepRef}
              className={sent ? 'ct-done' : 'ct-step'}
              key={sent ? 'sent' : stepId}
              move={move}
              onEnter={onEnter}
            >
              {sent ? (
                <Sent draft={draft} embedded={embedded} onRestart={restart} />
              ) : (
                <>
                  <div className="ct-meta">
                    {index > 0 ? (
                      <button
                        className="ct-back"
                        disabled={sending}
                        onClick={() => go(-1)}
                        type="button"
                      >
                        Back
                      </button>
                    ) : (
                      <span />
                    )}
                    <span className="ct-count">
                      {index + 1} of {steps.length}
                    </span>
                  </div>
                  <Question
                    analyticsId={analyticsId}
                    draft={draft}
                    flash={flash}
                    last={last}
                    onPick={pick}
                    problem={problem}
                    sending={sending}
                    status={status}
                    stepId={stepId}
                    update={update}
                  />
                </>
              )}
            </StepFrame>
          </AnimatePresence>
        </div>

        {/* Hidden from people and screen readers. A bot that fills it in is ignored. */}
        <input
          aria-hidden="true"
          autoComplete="off"
          className="pro-trap"
          name="website"
          tabIndex={-1}
        />
        <noscript>
          <p className="ct-route">
            This form needs JavaScript. Write to {site.supportEmail} instead, or to one of the
            addresses beside it.
          </p>
        </noscript>
      </form>
    </LazyMotion>
  )
}

/** Which way the form moves: on to the next question, or back to the one before. */
type Way = 1 | -1

/** How a step leaves and the next comes in. `quick` follows a pick's flash, which already waited. */
interface Move {
  quick: boolean
  still: boolean
  way: Way
}

/** The picked answer that flashes, and whether its letter key picked it. */
interface Flash {
  id: string
  key: boolean
}

const EASE_OUT = [0.2, 0.8, 0.2, 1] as const
const EASE_IN = [0.4, 0, 1, 1] as const
// A short slide: enough to say which way the form went, not so far that it feels slow.
const SHIFT = 28

const slide: Variants = {
  enter: ({ way, still }: Move) => (still ? { opacity: 1, x: 0 } : { opacity: 0, x: SHIFT * way }),
  shown: ({ still }: Move) => ({
    opacity: 1,
    x: 0,
    transition: still ? { duration: 0 } : { duration: 0.35, ease: EASE_OUT },
  }),
  leave: ({ way, quick, still }: Move) => ({
    opacity: 0,
    x: -SHIFT * way,
    transition: still ? { duration: 0 } : { duration: quick ? 0.16 : 0.2, ease: EASE_IN },
  }),
}

/** One step in the card. It slides in and out, and calls `onEnter` once it is in the page. */
function StepFrame({
  box,
  className,
  move,
  onEnter,
  children,
}: {
  box: RefObject<HTMLDivElement | null>
  className: string
  move: Move
  onEnter: (step: HTMLElement) => void
  children: ReactNode
}) {
  const latest = useRef(onEnter)
  latest.current = onEnter
  // Once per step, even where React runs effects twice, so focus and the burst fire once.
  const entered = useRef<boolean>(false)
  useEffect(() => {
    if (box.current && !entered.current) {
      entered.current = true
      latest.current(box.current)
    }
  }, [box])
  return (
    <m.div
      animate="shown"
      className={className}
      custom={move}
      exit="leave"
      initial="enter"
      ref={box}
      variants={slide}
    >
      {children}
    </m.div>
  )
}

/**
 * Eases the card to the height of the step in it, instead of jumping. The card has a
 * padding and a border around the measured body, so they are added back.
 */
function useGlideHeight(
  cardRef: RefObject<HTMLElement | null>,
  bodyRef: RefObject<HTMLElement | null>
) {
  useEffect(() => {
    const card = cardRef.current
    const body = bodyRef.current
    if (!(card && body)) {
      return
    }
    const observer = new ResizeObserver(() => {
      const style = getComputedStyle(card)
      const frame =
        Number.parseFloat(style.paddingTop) +
        Number.parseFloat(style.paddingBottom) +
        Number.parseFloat(style.borderTopWidth) +
        Number.parseFloat(style.borderBottomWidth)
      card.style.setProperty('--h', `${body.offsetHeight + frame}px`)
    })
    observer.observe(body)
    return () => observer.disconnect()
  }, [cardRef, bodyRef])
}

/** A short shake of a field the visitor has to fix. */
function nudge(field: HTMLElement | null | undefined) {
  if (!field || reducedMotion()) {
    return
  }
  field.animate(
    [
      { translate: '0 0' },
      { translate: '-4px 0' },
      { translate: '3px 0' },
      { translate: '-2px 0' },
      { translate: '0 0' },
    ],
    { duration: 320, easing: 'ease-out' }
  )
}

/**
 * The bar along the card's top. It reaches the end when the message is sent, not on the
 * last question, and shimmers while the message is on its way.
 */
function Progress({
  index,
  total,
  state,
}: {
  index: number
  total: number
  state: Status['kind']
}) {
  const done = state === 'sent'
  const share = done ? 1 : (index + 1) / (total + 1)
  return (
    <div
      aria-hidden={done ? true : undefined}
      aria-label="Progress"
      aria-valuemax={total}
      aria-valuemin={1}
      aria-valuenow={index + 1}
      aria-valuetext={`Question ${index + 1} of ${total}`}
      className="ct-bar"
      data-state={state}
      role="progressbar"
    >
      <span style={{ transform: `scaleX(${share})` }} />
    </div>
  )
}

/** One question: what it asks, the field or the answers, and the way on. */
function Question({
  analyticsId,
  stepId,
  draft,
  flash,
  problem,
  status,
  sending,
  last,
  onPick,
  update,
}: {
  analyticsId: string | null
  stepId: StepId
  draft: Draft
  flash: Flash | null
  problem: string | null
  status: Status
  sending: boolean
  last: boolean
  onPick: (from: ChoiceStep, value: string) => void
  update: (change: Partial<Draft>) => void
}) {
  const id = useId()
  const ids = { question: `${id}-q`, hint: `${id}-hint`, problem: `${id}-problem` }
  const describedBy = problem ? `${ids.problem} ${ids.hint}` : ids.hint
  const { question, hint, field } = questionParts({
    analyticsId,
    stepId,
    draft,
    flash,
    invalid: problem !== null,
    labelledBy: ids.question,
    describedBy,
    onPick,
    update,
  })
  // A step of answers moves on when one is picked; the button shows once one was picked.
  const button = !isChoice(stepId) || answerOf(stepId, draft) !== null
  return (
    <>
      <h2 className="ct-q" id={ids.question}>
        <Words text={question} />
      </h2>
      <p className="ct-hint rise" hidden={!hint} id={ids.hint} style={step(0, 200)}>
        {hint}
      </p>
      {field}
      {problem ? (
        <p className="ct-problem" id={ids.problem} role="alert">
          {problem}
        </p>
      ) : null}
      {status.kind === 'error' ? <Failure draft={draft} message={status.message} /> : null}
      {button ? <Actions last={last} sending={sending} stepId={stepId} /> : null}
      {last ? <RouteLine draft={draft} /> : null}
      {stepId === 'topic' ? (
        <p className="ct-note">
          Found a security problem? Don’t use this form:{' '}
          <a href={site.securityUrl}>report it privately on GitHub</a>.
        </p>
      ) : null}
    </>
  )
}

function questionParts({
  analyticsId,
  stepId,
  draft,
  flash,
  invalid,
  labelledBy,
  describedBy,
  onPick,
  update,
}: {
  analyticsId: string | null
  stepId: StepId
  draft: Draft
  flash: Flash | null
  invalid: boolean
  labelledBy: string
  describedBy: string
  onPick: (from: ChoiceStep, value: string) => void
  update: (change: Partial<Draft>) => void
}): { question: string; hint: string; field: ReactNode } {
  if (isChoice(stepId)) {
    return {
      question: choiceSteps[stepId].question,
      hint: '',
      field: (
        <Choices
          flash={flash}
          labelledBy={labelledBy}
          onPick={(value) => onPick(stepId, value)}
          options={choiceSteps[stepId].options}
          value={answerOf(stepId, draft)}
        />
      ),
    }
  }
  if (stepId === 'areas') {
    return {
      question:
        draft.kind === 'leave' ? 'Which lists should we take you off?' : 'Which data is it about?',
      hint: 'Pick all that apply.',
      field: (
        <AreaChoices
          kind={draft.kind}
          labelledBy={labelledBy}
          onToggle={(id) => update({ areas: toggled(draft.areas, id) })}
          value={draft.areas}
        />
      ),
    }
  }
  if (stepId === 'ids') {
    return {
      question: 'Help us find it',
      hint: 'Site analytics and app reports hold no name or email address. Only these ids find them.',
      field: (
        <IdFields
          analyticsId={analyticsId}
          areas={draft.areas}
          describedBy={describedBy}
          invalid={invalid}
          onChange={(telemetryId) => update({ telemetryId })}
          telemetryId={draft.telemetryId}
        />
      ),
    }
  }
  if (stepId === 'message') {
    const ask = askFor(draft)
    return {
      question: ask.question,
      hint: ask.hint,
      field: (
        <MessageField
          describedBy={describedBy}
          invalid={invalid}
          labelledBy={labelledBy}
          onChange={(message) => update({ message })}
          placeholder={ask.placeholder}
          value={draft.message}
        />
      ),
    }
  }
  const topic = topicOf(draft.topic ?? 'help')
  const required = topic.email === 'required'
  return {
    question: required ? 'How do we reach you?' : 'Can we follow up?',
    hint: contactHint(topic.id, required),
    field: (
      <div className="ct-fields">
        {topic.name ? (
          <Field
            autoComplete="name"
            label="Your name"
            onChange={(name) => update({ name })}
            optional
            value={draft.name}
          />
        ) : null}
        {topic.company ? (
          <Field
            autoComplete="organization"
            label="Company"
            onChange={(company) => update({ company })}
            optional
            value={draft.company}
          />
        ) : null}
        <Field
          autoComplete="email"
          describedBy={describedBy}
          focus
          invalid={invalid}
          label="Email"
          onChange={(email) => update({ email })}
          optional={!required}
          type="email"
          value={draft.email}
        />
      </div>
    ),
  }
}

function contactHint(topic: TopicId, required: boolean) {
  if (topic === 'privacy') {
    // Nobody verifies the address, so this is what keeps a stranger from getting your data.
    return 'We answer only to this address, so nobody else can ask for your data.'
  }
  return required
    ? 'We answer by email, and use your address for nothing else.'
    : 'Leave your email if we may ask you about it. You can leave it empty.'
}

/** The list with the item added, or taken out when it was in. */
const toggled = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item]

/**
 * The data areas, to tick as many as apply. Leaving a list offers only the lists. The
 * letter in front is the key that ticks it.
 */
function AreaChoices({
  kind,
  value,
  labelledBy,
  onToggle,
}: {
  kind: RequestKind | null
  value: DataAreaId[]
  labelledBy: string
  onToggle: (id: DataAreaId) => void
}) {
  return (
    <fieldset aria-labelledby={labelledBy} className="ct-choices">
      {areasFor(kind).map((area, i) => (
        <button
          aria-pressed={value.includes(area.id)}
          className="ct-choice rise"
          data-focus={i === 0 ? '' : undefined}
          data-many=""
          key={area.id}
          onClick={() => onToggle(area.id)}
          style={step(i, 260)}
          type="button"
        >
          <span aria-hidden="true" className="ct-key">
            {KEYS[i]}
          </span>
          <span className="ct-choice-text">
            <span className="ct-choice-label">{area.label}</span>
          </span>
          <span aria-hidden="true" className="ct-tick" />
        </button>
      ))}
    </fieldset>
  )
}

/**
 * The ids a data request needs: the analytics id this browser holds, which goes along by
 * itself, and the telemetry id the visitor copies from the app's data folder.
 */
function IdFields({
  areas,
  analyticsId,
  telemetryId,
  invalid,
  describedBy,
  onChange,
}: {
  areas: DataAreaId[]
  analyticsId: string | null
  telemetryId: string
  invalid: boolean
  describedBy: string
  onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <div className="ct-fields">
      {areas.includes('analytics') ? (
        <div className="ct-field rise" style={step(0, 260)}>
          <span className="ct-label">Site analytics</span>
          {analyticsId ? (
            <p className="ct-id">
              This browser’s analytics id goes with your request: <code>{analyticsId}</code>
            </p>
          ) : (
            <p className="ct-id">
              This browser has no analytics id, so we hold no site analytics we can tie to you here.
              Accepted analytics in another browser? Send the request from there.
            </p>
          )}
        </div>
      ) : null}
      {areas.includes('app') ? (
        <div className="ct-field rise" style={step(1, 260)}>
          <label htmlFor={id}>
            Telemetry id<span className="ct-optional"> (optional)</span>
          </label>
          <input
            aria-describedby={describedBy}
            aria-invalid={invalid ? true : undefined}
            autoComplete="off"
            className="ct-input"
            data-focus=""
            id={id}
            maxLength={100}
            onChange={(event) => onChange(event.target.value)}
            spellCheck={false}
            value={telemetryId}
          />
          <p className="ct-id">
            It is in the file <code>telemetry-id</code> in the app’s data folder.{' '}
            <SiteLink href={docPath('crash-reports')}>Where is it?</SiteLink>
          </p>
        </div>
      ) : null}
    </div>
  )
}

/**
 * Answers to pick from. Picking one moves on, after a flash that shows which. The letter
 * in front is the key that picks it.
 */
function Choices({
  options,
  value,
  flash,
  labelledBy,
  onPick,
}: {
  options: Option[]
  value: string | null
  flash: Flash | null
  labelledBy: string
  onPick: (id: string) => void
}) {
  return (
    <fieldset aria-labelledby={labelledBy} className="ct-choices">
      {options.map((option, i) => {
        // The answer picked before takes focus when the step opens, or else the first.
        const focus = value === null ? i === 0 : value === option.id
        return (
          <button
            aria-pressed={value === option.id}
            className="ct-choice rise"
            data-flash={flash?.id === option.id ? '' : undefined}
            data-focus={focus ? '' : undefined}
            data-key={flash?.id === option.id && flash.key ? '' : undefined}
            key={option.id}
            onClick={() => onPick(option.id)}
            style={step(i, 260)}
            type="button"
          >
            <span aria-hidden="true" className="ct-key">
              {KEYS[i]}
            </span>
            {option.media}
            <span className="ct-choice-text">
              <span className="ct-choice-label">{option.label}</span>
              {option.hint ? <span className="ct-choice-hint">{option.hint}</span> : null}
            </span>
            {option.note ? <span className="ct-choice-note">{option.note}</span> : null}
          </button>
        )
      })}
    </fieldset>
  )
}

function MessageField({
  value,
  placeholder,
  labelledBy,
  describedBy,
  invalid,
  onChange,
}: {
  value: string
  placeholder: string
  labelledBy: string
  describedBy: string
  invalid: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="ct-field rise" style={step(0, 260)}>
      <textarea
        aria-describedby={describedBy}
        aria-invalid={invalid ? true : undefined}
        aria-labelledby={labelledBy}
        className="ct-text"
        data-focus=""
        maxLength={MAX_MESSAGE}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          // Enter starts a new line here, so Cmd or Ctrl with Enter moves on.
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault()
            event.currentTarget.form?.requestSubmit()
          }
        }}
        placeholder={placeholder}
        rows={6}
        value={value}
      />
      {value.length > MAX_MESSAGE * 0.8 ? (
        <span className="ct-length">
          {value.length} / {MAX_MESSAGE}
        </span>
      ) : null}
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  autoComplete,
  optional = false,
  focus = false,
  invalid = false,
  describedBy,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'email'
  autoComplete: string
  optional?: boolean
  /** The field that takes focus when the step opens. */
  focus?: boolean
  invalid?: boolean
  describedBy?: string
}) {
  const id = useId()
  const email = type === 'email'
  return (
    <div className="ct-field rise" style={step(0, 260)}>
      <label htmlFor={id}>
        {label}
        {optional ? <span className="ct-optional"> (optional)</span> : null}
      </label>
      <input
        aria-describedby={describedBy}
        aria-invalid={invalid ? true : undefined}
        autoComplete={autoComplete}
        className="ct-input"
        data-focus={focus ? '' : undefined}
        id={id}
        maxLength={email ? 254 : 100}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={email ? false : undefined}
        type={type}
        value={value}
      />
    </div>
  )
}

function sendLabel(last: boolean, sending: boolean) {
  if (!last) {
    return 'Continue'
  }
  return sending ? 'Sending…' : 'Send message'
}

function Actions({ stepId, last, sending }: { stepId: StepId; last: boolean; sending: boolean }) {
  const platform = useVisitorPlatform()
  const keys = stepId === 'message' ? `${platform === 'macOS' ? '⌘' : 'Ctrl'} Enter` : 'Enter'
  return (
    <div className="ct-actions rise" style={step(1, 260)}>
      <button className="btn" data-size="lg" data-tone="primary" disabled={sending} type="submit">
        {sendLabel(last, sending)}
      </button>
      {sending ? null : (
        <span className="ct-enter">
          or press <kbd>{keys}</kbd>
        </span>
      )}
    </div>
  )
}

/** The line under the Send button: where the message goes, and who sees it. */
function RouteLine({ draft }: { draft: Draft }) {
  const topic = draft.topic ?? 'help'
  const to = destinationOf(topic, draft.founder)
  return (
    <p className="ct-route">
      <RouteText founder={draft.founder} to={to} topic={topic} />{' '}
      <Link to="/privacy">How we handle it</Link>
    </p>
  )
}

function RouteText({
  to,
  topic,
  founder,
}: {
  to: Destination
  topic: TopicId
  founder: FounderId | null
}) {
  if (to.kind === 'support') {
    return <>This opens a ticket in our support inbox. We answer by email.</>
  }
  if (to.kind === 'linear' && to.team === 'website') {
    return <>This goes to the issue tracker for the website, where we fix the docs.</>
  }
  if (to.kind === 'linear') {
    return (
      <>
        This goes to our issue tracker as a customer request. A copy without links, email addresses
        or keys may become a public GitHub issue.
      </>
    )
  }
  if (topic === 'founder') {
    return (
      <>
        This goes straight to {nameOf(founder)}, at <b>{to.to}</b>.
      </>
    )
  }
  return (
    <>
      This goes to <b>{to.to}</b>.
    </>
  )
}

/** Why the message did not go out, and where to write instead. */
function Failure({ draft, message }: { draft: Draft; message: string | null }) {
  const address = fallbackAddress(draft.topic ?? 'help', draft.founder)
  return (
    <p className="ct-problem" role="alert">
      {message ?? (
        <>
          {contactErrors.failed} Email <a href={`mailto:${address}`}>{address}</a> instead, and we
          will see it there.
        </>
      )}
    </p>
  )
}

/** After sending: where the message is now, what happens next, and one place to go. */
function sentCopy(draft: Draft): { title: string; where: string; reply: string; next: ReactNode } {
  const topic = draft.topic ?? 'help'
  const to = destinationOf(topic, draft.founder)
  const email = draft.email.trim().toLowerCase()
  const reply = `Watch for a reply at ${email}.`
  if (to.kind === 'support') {
    return {
      title: 'Your question is in our support inbox.',
      where: 'Support inbox',
      reply,
      next: (
        <SiteLink className="go" href={docPath('index')}>
          Read the docs while you wait
        </SiteLink>
      ),
    }
  }
  if (to.kind === 'linear') {
    return {
      title: to.label === 'Bug' ? 'Thanks for the report.' : 'Thanks for the idea.',
      where: 'Issue tracker',
      reply: email
        ? `It is in our issue tracker. We may write to you at ${email}.`
        : 'It is in our issue tracker, where we read every one.',
      next: (
        <Link className="go" to="/changelog">
          See what changed lately
        </Link>
      ),
    }
  }
  if (topic === 'founder') {
    return {
      title: `Your message is with ${nameOf(draft.founder)}.`,
      where: to.to,
      reply,
      next: (
        <Link className="go" to="/about">
          Meet the team
        </Link>
      ),
    }
  }
  if (topic === 'privacy') {
    return {
      title: 'Your request is with us.',
      where: to.to,
      // The GDPR gives us a month to answer a request about your data.
      reply: `We answer at ${email} within a month.`,
      next: (
        <Link className="go" to="/privacy">
          Read the privacy page
        </Link>
      ),
    }
  }
  return {
    title: 'Your message is with us.',
    where: to.to,
    reply,
    next: (
      <Link className="go" to="/pro">
        See what Arakun Pro adds
      </Link>
    ),
  }
}

function Sent({
  draft,
  embedded,
  onRestart,
}: {
  draft: Draft
  embedded: boolean
  onRestart: () => void
}) {
  const { title, where, reply, next } = sentCopy(draft)
  // A form set in a page leaves the reader there, so no link away from it.
  const away = embedded ? null : next
  return (
    <>
      <RaccoonSpot className="ct-rk" mood="happy" size={64} />
      <StatusPill label={`Delivered · ${where}`} tone="success" />
      <h2 className="ct-q" data-focus="" tabIndex={-1}>
        <Words text={title} />
      </h2>
      <p className="ct-hint rise" style={step(0, 200)}>
        {reply}
      </p>
      <div className="ct-actions rise" style={step(1, 260)}>
        <button className="btn" data-tone="secondary" onClick={onRestart} type="button">
          Send another message
        </button>
        {away}
      </div>
    </>
  )
}

/** Other ways to reach us, beside the form: for people who prefer email, and without JavaScript. */
export function ContactOther() {
  return (
    <aside className="ct-other" data-section="contact-other">
      <div>
        <h2>Rather write an email?</h2>
        <ul>
          <li>
            Help: <a href={`mailto:${site.supportEmail}`}>{site.supportEmail}</a>
          </li>
          <li>
            Sales: <a href={`mailto:${site.salesEmail}`}>{site.salesEmail}</a>
          </li>
          <li>
            Privacy: <a href={`mailto:${site.privacyEmail}`}>{site.privacyEmail}</a>
          </li>
        </ul>
      </div>
      <div>
        <h2>Out in the open</h2>
        <p>
          Bugs and ideas are welcome on <a href={site.issuesUrl}>GitHub</a> too, where anyone can
          follow them.
        </p>
      </div>
    </aside>
  )
}

/** A button on an inline form: what it says, and the topic it opens the form on. */
export interface InlineAction {
  label: string
  topic: TopicId
}

/**
 * The contact form set in another page, closed until a button opens it on that button's
 * topic. A page that opens it from elsewhere, such as a release on the changelog, passes
 * `open` and `onOpen`. A link to `#<id>` opens a form with one button, as the privacy
 * page's link at the top does.
 */
export function InlineContact({
  id,
  title,
  lead,
  actions,
  page,
  version,
  open,
  onOpen,
}: {
  id?: string
  title: string
  lead: string
  actions: InlineAction[]
  page?: string
  version?: string
  open?: TopicId | null
  onOpen?: (topic: TopicId | null) => void
}) {
  const [own, setOwn] = useState<TopicId | null>(null)
  const current = open === undefined ? own : open
  const setOpen = onOpen ?? setOwn
  const formId = useId()
  const only = actions.length === 1 ? actions[0].topic : null

  // An address ending in #<id> opens the form on load. A click on a link to it opens it too,
  // even when the address already ends in it and no hashchange fires, as after a close.
  useEffect(() => {
    if (!(id && only)) {
      return
    }
    if (location.hash === `#${id}`) {
      setOpen(only)
    }
    const onClick = (event: MouseEvent) => {
      // A link that handles itself, such as a release's on the changelog, or a click that
      // opens a new tab, is not ours to answer.
      const plain =
        !event.defaultPrevented &&
        event.button === 0 &&
        !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      if (plain && (event.target as Element | null)?.closest?.(`a[href="#${id}"]`)) {
        setOpen(only)
      }
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [id, only, setOpen])

  return (
    <section className="ct-inline" data-section="contact-inline" id={id}>
      <div className="ct-inline-head">
        <div>
          <h2>{title}</h2>
          <p>{lead}</p>
        </div>
        <div className="ct-inline-actions">
          {actions.map((action) => {
            const opened = current === action.topic
            return (
              <button
                aria-controls={opened ? formId : undefined}
                aria-expanded={opened}
                className="btn"
                data-tone={opened ? 'primary' : 'secondary'}
                key={action.topic}
                onClick={() => {
                  if (!opened) {
                    track('contact inline opened', { topic: action.topic })
                  }
                  setOpen(opened ? null : action.topic)
                }}
                type="button"
              >
                {action.label}
              </button>
            )
          })}
        </div>
      </div>
      {current ? (
        <div id={formId}>
          <ContactForm
            embedded
            key={`${current}:${version ?? ''}`}
            page={page}
            topic={current}
            version={version}
          />
        </div>
      ) : null}
    </section>
  )
}
