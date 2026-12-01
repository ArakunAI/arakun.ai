import { createFileRoute } from '@tanstack/react-router'
import { ContactForm, ContactOther } from '#/components/contact'
import { PageHeader } from '#/components/ui'
import { contactSearchOf } from '#/contact'
import { innerPageHead } from '#/seo'
import { pages } from '#/site'

const page = pages.contact

export const Route = createFileRoute('/contact')({
  // A link opens the form past the questions it answers (src/contact.ts).
  validateSearch: contactSearchOf,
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
