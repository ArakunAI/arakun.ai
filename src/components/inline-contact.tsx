import { lazy, Suspense, useEffect, useId, useState } from 'react'
import { track } from '#/analytics'
import type { TopicId } from '#/contact'

// The form is most of the contact page's code. A page that only offers it loads it when a
// visitor opens it.
const ContactForm = lazy(() =>
  import('./contact').then((module) => ({ default: module.ContactForm }))
)

/** A button on an inline form: what it says, and the topic it opens the form on. */
export interface InlineAction {
  label: string
  topic: TopicId
}

/**
 * The contact form set in another page, closed until a button opens it on that button's
 * topic. A link to `#<id>` opens a form with one button, as the privacy page's link at the
 * top does.
 */
export function InlineContact({
  id,
  title,
  lead,
  actions,
}: {
  id?: string
  title: string
  lead: string
  actions: InlineAction[]
}) {
  const [current, setCurrent] = useState<TopicId | null>(null)
  const formId = useId()
  const only = actions.length === 1 ? actions[0].topic : null

  // An address ending in #<id> opens the form on load. A click on a link to it opens it too,
  // even when the address already ends in it and no hashchange fires, as after a close.
  useEffect(() => {
    if (!(id && only)) {
      return
    }
    if (location.hash === `#${id}`) {
      setCurrent(only)
    }
    const onClick = (event: MouseEvent) => {
      // A link that handles itself, or a click that opens a new tab, is not ours to answer.
      const plain =
        !event.defaultPrevented &&
        event.button === 0 &&
        !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      if (plain && (event.target as Element | null)?.closest?.(`a[href="#${id}"]`)) {
        setCurrent(only)
      }
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [id, only])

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
                  setCurrent(opened ? null : action.topic)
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
          <Suspense>
            <ContactForm embedded key={current} topic={current} />
          </Suspense>
        </div>
      ) : null}
    </section>
  )
}
