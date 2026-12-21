import { createFileRoute } from '@tanstack/react-router'
import { faqJsonLd, LandingPageView } from '#/components/landing'
import { landingPage } from '#/landing-pages'
import { innerPageHead } from '#/seo'
import { pages } from '#/site'

export const Route = createFileRoute('/claude-code-worktrees')({
  head: () => innerPageHead(pages.claudeWorktrees, [faqJsonLd(landingPage('claudeWorktrees'))]),
  component: () => <LandingPageView pageKey="claudeWorktrees" />,
})
