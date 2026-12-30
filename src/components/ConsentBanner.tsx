import { Link } from '@tanstack/react-router'
import { acceptAnalytics, declineAnalytics, useAnalytics } from '#/analytics'
import { m } from '#/paraglide/messages'
import { RaccoonSpot } from './raccoon-art'

export function ConsentBanner() {
  const { showBanner } = useAnalytics()
  if (!showBanner) {
    return null
  }
  return (
    <aside aria-label={m.consent_label()} className="consent">
      <div className="wrap">
        <div className="consent-rk">
          <RaccoonSpot size={44} />
          <Cookie />
        </div>
        <p>
          <strong>{m.consent_title()}</strong> {m.consent_text()}{' '}
          <Link to="/privacy">{m.consent_privacy()}</Link>
        </p>
        {/* Both answers look the same, so saying no is as easy as saying yes. */}
        <div className="actions">
          <button className="btn" data-tone="secondary" onClick={declineAnalytics} type="button">
            {m.consent_decline()}
          </button>
          <button className="btn" data-tone="secondary" onClick={acceptAnalytics} type="button">
            {m.consent_accept()}
          </button>
        </div>
      </div>
    </aside>
  )
}

/** The raccoon's cookie, with a bite out of its top right. */
function Cookie() {
  return (
    <svg aria-hidden="true" className="cookie" viewBox="0 0 24 24">
      <path d="M13 2a5 5 0 0 0 4 6 4 4 0 0 0 5 4A10 10 0 1 1 13 2Z" />
      <g className="chips">
        <circle cx="9" cy="8.5" r="1.6" />
        <circle cx="7.5" cy="14.5" r="1.6" />
        <circle cx="13" cy="12.5" r="1.6" />
        <circle cx="14" cy="18" r="1.6" />
      </g>
    </svg>
  )
}
