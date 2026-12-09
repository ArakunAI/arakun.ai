import { createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { SiteLink } from '#/components/site-link'
import { InstallBand, PageHeader, SessionRow, ShotCrop, useGlideToHash } from '#/components/ui'
import { docPath } from '#/docs-data'
import type { FeatureGroup } from '#/features'
import { featureGroups, featureLink } from '#/features'
import { localPage } from '#/page-text'
import { m } from '#/paraglide/messages'
import { innerPageHead } from '#/seo'
import { agents, sessions } from '#/site'

export const Route = createFileRoute('/features')({
  head: () => innerPageHead(localPage('features')),
  component: Features,
})

const featureCount = featureGroups.reduce((sum, group) => sum + group.items.length, 0)

/** What each group shows beside its list: a part of a real capture, or what it prints. */
const visuals: Record<string, ReactNode> = {
  run: <ShotCrop eager h={0.6} name="app" w={0.62} x={0.187} y={0.055} />,
  review: <ShotCrop h={0.42} name="diff" w={0.62} x={0.187} y={0.055} />,
  notices: (
    <div className="feed">
      {sessions.map((session) => (
        <SessionRow key={session.text} {...session} />
      ))}
    </div>
  ),
  palette: <ShotCrop h={0.668} name="palette" w={0.692} x={0.154} y={0.161} />,
  command: (
    <div className="term ref-term">
      <i>$ </i>
      <b>arakun run</b> --port 5173 npm run dev
      {'\n'}
      <i>$ </i>
      <b>arakun browse</b> -s <u>localhost:5173</u>
      {'\n'}
      <i>$ </i>
      <b>arakun logs</b> 2 --until compiled
      {'\n'}
      <i>$ </i>
      <b>arakun shrink</b> -- npm test
      {'\n'}
      <i>$ </i>
      <b>arakun fetch</b> <u>https://example.com</u>
    </div>
  ),
  customize: <ShotCrop h={0.6} maxWidth={440} name="customize" w={0.228} x={0.772} y={0.01} />,
}

function Features() {
  const glideToHash = useGlideToHash()
  return (
    <>
      <PageHeader {...localPage('features')} fact={m.features_count({ count: featureCount })} />

      <div className="wrap ref">
        <nav aria-label={m.features_toc()} className="ftoc">
          <span className="mono-label">{m.features_toc()}</span>
          {featureGroups.map((group) => (
            <a href={`#${group.id}`} key={group.id} onClick={glideToHash}>
              {group.title}
            </a>
          ))}
        </nav>
        <div className="ref-groups">
          {featureGroups.map((group) => (
            <Group group={group} key={group.id} />
          ))}
        </div>
      </div>

      <InstallBand />
    </>
  )
}

function Group({ group }: { group: FeatureGroup }) {
  const visual = visuals[group.id]
  return (
    <section className="ref-group" data-reveal="" data-section={group.id} id={group.id}>
      <div className="stack">
        <h2 className="h2">{group.title}</h2>
        <p className="lead">{group.lead}</p>
      </div>
      {visual ? <div className="ref-visual">{visual}</div> : null}
      {group.id === 'run' ? (
        <ul aria-label={m.features_agents()} className="ref-agents">
          {agents.map((agent) => (
            <li key={agent.slug}>
              <SiteLink href={docPath(agent.slug)}>{agent.name}</SiteLink>
            </li>
          ))}
        </ul>
      ) : null}
      <ul className="ref-items">
        {group.items.map((item) => (
          <li key={item.title}>
            <SiteLink href={featureLink(item)}>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </SiteLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
