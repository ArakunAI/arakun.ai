import { createFileRoute } from '@tanstack/react-router'
import { ContactForm, ContactOther } from '#/components/contact'
import { PageHeader } from '#/components/ui'
import type { FounderId, TopicId } from '#/contact'
import { isFounderId, isTopicId } from '#/contact'
import { innerPageHead } from '#/seo'
import { pages } from '#/site'

const page = pages.contact

/**
 * A link can open the form on a topic, past the first question: /contact?topic=sales, or
 * /contact?topic=founder&to=rik-visser for one founder. Anything else starts at the top.
 */
interface ContactSearch {
  to?: FounderId
  topic?: TopicId
}

export const Route = createFileRoute('/contact')({
  validateSearch: (search: Record<string, unknown>): ContactSearch => ({
    ...(isTopicId(search.topic) ? { topic: search.topic } : {}),
    ...(isFounderId(search.to) ? { to: search.to } : {}),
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
