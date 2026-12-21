import { createFileRoute } from '@tanstack/react-router'
import { faqJsonLd, LandingPageView } from '#/components/landing'
import { landingPage } from '#/landing-pages'
import { innerPageHead } from '#/seo'
import { pages } from '#/site'

export const Route = createFileRoute('/claude-code-linux')({
  head: () => innerPageHead(pages.claudeLinux, [faqJsonLd(landingPage('claudeLinux'))]),
  component: () => <LandingPageView pageKey="claudeLinux" />,
})
