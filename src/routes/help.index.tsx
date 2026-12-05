import { createFileRoute } from '@tanstack/react-router'
import { HelpDocs, HelpTalk } from '#/components/help'
import { PageHeader } from '#/components/ui'
import { localPage } from '#/page-text'
import { innerPageHead } from '#/seo'

/** The help center: the docs by topic, and the ways to reach a person. */
export const Route = createFileRoute('/help/')({
  head: () => innerPageHead(localPage('help')),
  component: Help,
})

function Help() {
  const page = localPage('help')
  return (
    <>
      <PageHeader label={page.label} lead={page.lead} title={page.title} />
      <div className="wrap hc">
        <HelpTalk />
        <HelpDocs />
      </div>
    </>
  )
}
