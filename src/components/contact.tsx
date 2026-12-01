import { Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import type { Variants } from 'motion/react'
import { AnimatePresence, domAnimation, LazyMotion, m } from 'motion/react'
import type { FormEvent, ReactNode, RefObject } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { track } from '#/analytics'
import { authors } from '#/blog-data'
import type { Destination, FounderId, PlatformId, TopicId } from '#/contact'
import {
  contactErrors,
  destinationOf,
  fallbackAddress,
  founderOf,
  founders,
  isEmail,
  listedTopics,
  MAX_MESSAGE,
  platforms,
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

type StepId = 'topic' | 'founder' | 'message' | 'platform' | 'contact'
type ChoiceStep = 'topic' | 'founder' | 'platform'

interface Draft {
  company: string
  email: string
  founder: FounderId | null
  message: string
  name: string
  platform: PlatformId | null
  topic: TopicId | null
}

type Status =
  | { kind: 'editing' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'error'; message: string | null }

const EMPTY: Draft = {
  company: '',
  email: '',
  founder: null,
  message: '',
  name: '',
  platform: null,
  topic: null,
}

const KEYS = ['A', 'B', 'C', 'D', 'E', 'F']

/** The questions for a topic, in order. Before a topic is picked, help's stand in. */
function stepsFor(topic: TopicId | null): StepId[] {
  const { to, platform } = topicOf(topic ?? 'help')
  return [
    'topic',
    ...(to === 'founder' ? (['founder'] as const) : []),
    'message',
    ...(platform ? (['platform'] as const) : []),
    'contact',
  ]
}

/** Where a link to the page starts: after the questions its address already answers. */
function startOf(draft: Draft): number {
  if (!draft.topic) {
    return 0
  }
  const steps = stepsFor(draft.topic)
  return steps.indexOf(steps.includes('founder') && !draft.founder ? 'founder' : 'message')
}

const isChoice = (stepId: StepId): stepId is ChoiceStep =>
  stepId === 'topic' || stepId === 'founder' || stepId === 'platform'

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
    question: 'What is your question or request?',
    hint: 'Asking about the app’s reports? Add the id from your telemetry-id file, so we can find them.',
    placeholder: 'Please delete what you hold about me…',
  },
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
  return asks[draft.topic ?? 'help']
}

/** What each founder looks after, from their bios on the about page. */
const founderHints: Record<FounderId, string> = {
  'karlo-aldrete': 'Where Arakun goes next, and the people who use it.',
  'rik-visser': 'The Rust app, the website and the docs.',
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
  platform: {
    question: 'Which system do you run Arakun on?',
    options: platforms.map((p) => ({ id: p.id, label: p.label })),
  },
}

function answerOf(stepId: ChoiceStep, draft: Draft): string | null {
  if (stepId === 'topic') {
    return draft.topic
  }
  return stepId === 'founder' ? draft.founder : draft.platform
}

function answer(stepId: ChoiceStep, value: string): Partial<Draft> {
  if (stepId === 'topic') {
    return { topic: value as TopicId }
  }
  return stepId === 'founder' ? { founder: value as FounderId } : { platform: value as PlatformId }
}

/** What is missing before the visitor can move on from a step, if anything. */
function problemWith(stepId: StepId, draft: Draft): string | null {
  if (isChoice(stepId)) {
    if (answerOf(stepId, draft)) {
      return null
    }
    return stepId === 'platform' ? 'Pick one, or “Not installed yet”.' : contactErrors[stepId]
  }
  if (stepId === 'message') {
    const { length } = draft.message.trim()
    if (length === 0) {
      return contactErrors.message
    }
    return length > MAX_MESSAGE ? contactErrors.long : null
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
  contactErrors.busy,
])

/** A refusal the visitor can act on, as the server wrote it; null for a failure. */
const shownError = (error: unknown) =>
  error instanceof Error && SHOWN.has(error.message) ? error.message : null

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Letters pick an answer from anywhere on the page, unless the visitor is typing. */
function useLetterKeys(enabled: boolean, onLetter: (index: number) => void) {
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
      const index = KEYS.indexOf(event.key.toUpperCase())
      if (index !== -1) {
        event.preventDefault()
        latest.current(index)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [enabled])
}

export function ContactForm({ topic, founder }: { topic?: TopicId; founder?: FounderId }) {
  const send = useServerFn(sendContact)
  const [draft, setDraft] = useState<Draft>(() => ({
    ...EMPTY,
    topic: topic ?? null,
    founder: founder ?? null,
  }))
  const [at, setAt] = useState(() =>
    startOf({ ...EMPTY, topic: topic ?? null, founder: founder ?? null })
  )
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

  const steps = stepsFor(draft.topic)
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
    update(answer(from, value))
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

  useLetterKeys(isChoice(stepId) && !sent, (letter) => {
    if (isChoice(stepId)) {
      const option = choiceSteps[stepId].options[letter]
      if (option) {
        pick(stepId, option.id, true)
      }
    }
  })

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
      await send({ data: { ...draft, website } })
      track('contact sent', { topic: draft.topic })
      aim(1)
      setStatus({ kind: 'sent' })
    } catch (error) {
      setStatus({ kind: 'error', message: shownError(error) })
    }
  }

  const restart = () => {
    setDraft(EMPTY)
    setStatus({ kind: 'editing' })
    setProblem(null)
    aim(-1)
    setAt(0)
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
                <Sent draft={draft} onRestart={restart} />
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
  stepId,
  draft,
  flash,
  invalid,
  labelledBy,
  describedBy,
  onPick,
  update,
}: {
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
    hint: required
      ? 'We answer by email, and use your address for nothing else.'
      : 'Leave your email if we may ask you about it. You can leave it empty.',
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
  return {
    title: 'Your message is with us.',
    where: to.to,
    reply,
    next:
      topic === 'sales' ? (
        <Link className="go" to="/pro">
          See what Arakun Pro adds
        </Link>
      ) : (
        <Link className="go" to="/privacy">
          Read the privacy page
        </Link>
      ),
  }
}

function Sent({ draft, onRestart }: { draft: Draft; onRestart: () => void }) {
  const { title, where, reply, next } = sentCopy(draft)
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
        {next}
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
