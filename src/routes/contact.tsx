import { createFileRoute } from '@tanstack/react-router'
import { ContactForm, ContactOther } from '#/components/contact'
import { PageHeader } from '#/components/ui'
import { contactSearchOf } from '#/contact'
import { localPage } from '#/page-text'
import { innerPageHead } from '#/seo'
export const Route = createFileRoute('/contact')({
  // A link opens the form past the questions it answers (src/contact.ts).
  validateSearch: contactSearchOf,
  head: () => innerPageHead(localPage('contact')),
  component: Contact,
})

function Contact() {
  const { topic, to, page: docsPage, version } = Route.useSearch()
  const page = localPage('contact')
  return (
    <>
      <PageHeader label={page.label} lead={page.lead} title={page.title} />
      <div className="wrap ct-layout">
        {/* A new link to the page, such as from the footer while on it, starts over. */}
        <ContactForm
          founder={to}
          key={`${topic ?? ''}:${to ?? ''}:${docsPage ?? ''}:${version ?? ''}`}
          page={docsPage}
          topic={topic}
          version={version}
        />
        <ContactOther />
      </div>
    </>
  )
}
