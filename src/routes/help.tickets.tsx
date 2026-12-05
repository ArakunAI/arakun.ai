import { createFileRoute } from '@tanstack/react-router'
import { HelpTickets } from '#/components/help-tickets'
import { PageHeader } from '#/components/ui'
import { m } from '#/paraglide/messages'
import { ticketsSearchOf } from '#/support-portal'

/**
 * The tickets a visitor opened, where the link in each of our emails about one leads
 * (`?ticket=<number>`). What it shows depends on who reads it, so it stays out of search
 * results and the sitemap, and no Referer header carries a ticket's number elsewhere.
 */
export const Route = createFileRoute('/help/tickets')({
  validateSearch: ticketsSearchOf,
  head: () => ({
    meta: [
      { title: m.tickets_tab() },
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: Tickets,
})

function Tickets() {
  const search = Route.useSearch()
  return (
    <>
      <PageHeader label={m.page_help_label()} lead={m.tickets_lead()} title={m.tickets_title()} />
      <div className="wrap tk">
        <HelpTickets search={search} />
      </div>
    </>
  )
}
