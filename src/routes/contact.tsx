import { createFileRoute } from '@tanstack/react-router'
import { ContactForm, ContactOther } from '#/components/contact'
import { PageHeader } from '#/components/ui'
import type { FounderId, TopicId } from '#/contact'
import { isFounderId, isListedTopicId } from '#/contact'
import { innerPageHead } from '#/seo'
import { pages } from '#/site'

const page = pages.contact

/**
 * A link can open the form on a topic, past the first question: /contact?topic=sales, or
 * /contact?topic=founder&to=rik-visser for one founder. Anything else, such as the docs
 * topic only a docs page opens, starts at the top.
 */
interface ContactSearch {
  to?: FounderId
  topic?: TopicId
}

export const Route = createFileRoute('/contact')({
  // Each key is set, even to undefined: a key left out keeps the raw value the root route
  // already read from the address, so ?topic=docs would get through.
  validateSearch: (search: Record<string, unknown>): ContactSearch => ({
    topic: isListedTopicId(search.topic) ? search.topic : undefined,
    to: isFounderId(search.to) ? search.to : undefined,
  }),
  head: () => innerPageHead(page),
  component: Contact,
})

function Contact() {
  const { topic, to } = Route.useSearch()
  return (
    <>
      <PageHeader label={page.label} lead={page.lead} title={page.title} />
      <div className="wrap ct-layout">
        {/* A new link to the page, such as from the footer while on it, starts over. */}
        <ContactForm founder={to} key={`${topic ?? ''}:${to ?? ''}`} topic={topic} />
        <ContactOther />
      </div>
    </>
  )
}
