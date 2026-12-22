import { createFileRoute } from '@tanstack/react-router'
import { InlineContact } from '#/components/contact'
import { SiteLink } from '#/components/site-link'
import type { Tone } from '#/components/ui'
import {
  DownloadButton,
  InstallLine,
  PageHeader,
  Principle,
  StatusPill,
  tagSection,
  useLatest,
  useVisitorPlatform,
} from '#/components/ui'
import { docPath } from '#/docs-data'
import { downloadPath } from '#/download-links'
import { localPage } from '#/page-text'
import { m } from '#/paraglide/messages'
import { rich } from '#/rich'
import { innerPageHead, softwareApplication } from '#/seo'
import type { Platform } from '#/site'
import { site } from '#/site'

export const Route = createFileRoute('/download')({
  head: () => innerPageHead(localPage('download'), [softwareApplication()]),
  component: Download,
})

// Status and note are message functions, called at render in the page's language.
const platforms: {
  name: string
  downloads: Platform[]
  status: () => string
  tone: Tone
  note: () => string
}[] = [
  {
    name: 'Linux',
    downloads: ['Linux', 'Linux arm64'],
    status: m.download_supported,
    tone: 'success',
    note: m.download_linux_note,
  },
  {
    name: 'Windows',
    downloads: ['Windows'],
    status: m.download_beta,
    tone: 'attention',
    note: m.download_windows_note,
  },
  {
    name: 'macOS',
    downloads: ['macOS'],
    status: m.download_beta,
    tone: 'attention',
    note: m.download_macos_note,
  },
]

function Download() {
  const latest = useLatest()
  const visitor = useVisitorPlatform()
  return (
    <>
      <PageHeader {...localPage('download')} fact={`v${latest.version}`} />

      <section className="wrap installs" data-section="install-lines">
        <div>
          <span className="mono-label">{m.download_unix()}</span>
          <InstallLine />
        </div>
        <div>
          <span className="mono-label">{m.download_windows()}</span>
          <InstallLine shell="powershell" />
        </div>
      </section>

      <section
        className="wrap grid-3"
        data-section="platforms"
        style={{ paddingTop: 'var(--spacing-16)', gap: 'var(--spacing-6)' }}
      >
        {platforms.map((platform) => (
          <article className="pc" key={platform.name}>
            <div className="h">
              <h2>{platform.name}</h2>
              <StatusPill label={platform.status()} tone={platform.tone} />
            </div>
            <p>{platform.note()}</p>
            <div
              className="a"
              style={{ display: 'flex', gap: 'var(--spacing-3)', flexWrap: 'wrap' }}
            >
              {platform.downloads.map((download) => (
                // One amber primary per view: the build for the visitor's system.
                <DownloadButton
                  key={download}
                  platform={download}
                  tone={download === visitor ? 'primary' : 'secondary'}
                />
              ))}
            </div>
          </article>
        ))}
      </section>

      <section className="wrap" data-section="server" style={{ paddingTop: 'var(--spacing-6)' }}>
        <article className="pc">
          <div className="h">
            <h2>{m.download_server_title()}</h2>
            <StatusPill label="Linux x86_64 · arm64" tone="draft" />
          </div>
          <p>{m.download_server_text()}</p>
          {/* As in the install lines above: as wide as the command, not the card. */}
          <div style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
            <InstallLine shell="server" />
          </div>
          <div className="a" style={{ display: 'flex', gap: 'var(--spacing-3)', flexWrap: 'wrap' }}>
            <SiteLink className="btn" data-tone="secondary" href={docPath('server')}>
              {m.download_server_setup()}
            </SiteLink>
            {latest.server.x86_64 ? (
              <a
                className="btn"
                data-tone="ghost"
                href={downloadPath({ server: 'x86_64' })}
                onClick={(e) => tagSection(e.currentTarget)}
                rel="nofollow"
              >
                {m.download_server_file()}
              </a>
            ) : null}
            {latest.server.arm64 ? (
              <a
                className="btn"
                data-tone="ghost"
                href={downloadPath({ server: 'arm64' })}
                onClick={(e) => tagSection(e.currentTarget)}
                rel="nofollow"
              >
                {m.download_server_file_arm()}
              </a>
            ) : null}
          </div>
        </article>
      </section>

      <section className="wrap section" data-reveal="" data-section="after-install">
        <div className="stack" style={{ maxWidth: 720 }}>
          <h2 className="h2">{m.download_after_title()}</h2>
          <p className="lead">
            {rich(m.download_after_lead(), {
              link: (text) => <SiteLink href={docPath('install')}>{text}</SiteLink>,
            })}
          </p>
        </div>
        <div className="grid-3" style={{ marginTop: 'var(--spacing-12)' }}>
          <Principle
            body={m.download_checked_body()}
            num={m.download_checked_num()}
            title={m.download_checked_title()}
          />
          <Principle
            body={m.download_updates_body()}
            num={m.download_updates_num()}
            title={m.download_updates_title()}
          />
          <Principle
            body={m.download_linux_body()}
            num={m.download_linux_num()}
            title={m.download_linux_title()}
          />
        </div>
      </section>

      <div className="wrap">
        <InlineContact
          actions={[{ label: m.download_help_action(), topic: 'help' }]}
          lead={m.download_help_lead()}
          title={m.download_help_title()}
        />
      </div>

      <section className="wrap section grid-3" data-reveal="" data-section="principles">
        <Principle
          body={m.download_open_body()}
          num={m.download_open_num()}
          title={m.download_open_title({ license: site.license })}
        />
        <Principle
          body={m.download_native_body()}
          num={m.download_native_num()}
          title={m.download_native_title()}
        />
        <Principle
          body={m.download_agents_body()}
          num={m.download_agents_num()}
          title={m.download_agents_title()}
        />
      </section>
    </>
  )
}
