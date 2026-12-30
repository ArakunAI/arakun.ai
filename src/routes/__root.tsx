import { BuildMeta } from '@rivi-software/deploy-watch/react'
import { createRootRoute, HeadContent, Outlet, Scripts, useLocation } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useSectionViews } from '#/analytics'
import { CelebrateProvider } from '#/components/Celebrate'
import { ConsentBanner } from '#/components/ConsentBanner'
import { SiteFooter, SiteNav } from '#/components/chrome'
import { RaccoonSpot } from '#/components/raccoon-art'
import { SiteLink } from '#/components/site-link'
import { ButtonLink } from '#/components/ui'
import { useSiteLanguage } from '#/components/use-site-language'
import { docPath } from '#/docs-path'
import { siteDescription } from '#/page-text'
import { m } from '#/paraglide/messages'
import { getLatest } from '#/releases'
import { pageMeta } from '#/seo'
import { site } from '#/site'
import appCss from '#/styles.css?url'

// Runs before first paint so the page never flashes the wrong theme.
// Dark is the default; a saved choice wins, then the system preference.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.documentElement.dataset.theme=t}catch(e){}})()`

// Marks each lazy image once it has loaded or failed, so CSS can fade lazy images in instead of
// letting them pop in. One listener on the document also covers pages React renders later.
// The attribute on <html> tells the CSS the marks will come; without it nothing is hidden.
const IMAGE_SCRIPT = `(function(){document.documentElement.dataset.imgFade='';function m(e){var t=e.target;if(t&&t.tagName==='IMG'&&t.loading==='lazy')t.dataset.loaded=''}document.addEventListener('load',m,true);document.addEventListener('error',m,true)})()`

export const Route = createRootRoute({
  // The release every page offers: the hero, the download buttons and the footer.
  loader: () => getLatest(),
  // The server asks GitHub at most every ten minutes, so asking it more often gains nothing.
  staleTime: 10 * 60 * 1000,
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: `${site.name} · ${m.site_title()}` },
      { name: 'description', content: siteDescription() },
      { property: 'og:site_name', content: site.name },
      { property: 'og:type', content: 'website' },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { name: 'twitter:card', content: 'summary_large_image' },
      // The home card. Pages override these with their own (pageMeta); a page that doesn't keeps this one.
      ...pageMeta({
        path: '/',
        title: `${site.name} · ${m.site_title()}`,
        description: siteDescription(),
      }),
      { name: 'theme-color', content: '#0b0b0b' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', type: 'image/svg+xml', href: '/brand/favicon.svg' },
      { rel: 'apple-touch-icon', sizes: '180x180', href: '/brand/apple-touch-icon.png' },
      { rel: 'manifest', href: '/manifest.webmanifest' },
    ],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
  notFoundComponent: NotFound,
})

function RootDocument({ children }: { children: ReactNode }) {
  const language = useSiteLanguage()
  return (
    <html lang={language} suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed string of ours. It sets the theme before the first paint, so the page never flashes the wrong one. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed string of ours. It must listen before the first image loads. */}
        <script dangerouslySetInnerHTML={{ __html: IMAGE_SCRIPT }} />
        <HeadContent />
        <BuildMeta />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function RootLayout() {
  useSectionViews()
  const pathname = useLocation({ select: (l) => l.pathname })
  // The live poll is a page for a phone in a talk: no header or footer around it.
  const bare = pathname === '/vote' || pathname.startsWith('/vote/')
  // A link from a Dutch page to the English help center changes the language without a reload.
  // Links keep the href they were built with, so the page renders afresh in its language.
  const language = useSiteLanguage()
  return (
    <CelebrateProvider key={language}>
      {/* One box, so the consent banner sits below it, at the end of the page. */}
      <div>
        {!bare && <SiteNav />}
        <main>
          <Outlet />
        </main>
        {!bare && <SiteFooter />}
      </div>
      <ConsentBanner />
    </CelebrateProvider>
  )
}

function NotFound() {
  return (
    <header className="ph wrap">
      <RaccoonSpot className="nf-rk" mood="asleep" size={96} />
      <span className="mono-label">404</span>
      <h1>{m.not_found_title()}</h1>
      <p>{m.not_found_text()}</p>
      <div className="nf-actions">
        <ButtonLink to="/">{m.not_found_home()}</ButtonLink>
        <SiteLink className="btn" data-tone="ghost" href={docPath('index')}>
          {m.nav_docs()}
        </SiteLink>
        <ButtonLink to="/help" tone="ghost">
          {m.nav_help()}
        </ButtonLink>
      </div>
    </header>
  )
}
