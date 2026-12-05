import { Link } from '@tanstack/react-router'
import { acceptAnalytics, declineAnalytics, useAnalytics } from '#/analytics'
import { m } from '#/paraglide/messages'

export function ConsentBanner() {
  const { showBanner } = useAnalytics()
  if (!showBanner) {
    return null
  }
  return (
    <aside aria-label={m.consent_label()} className="consent">
      <p>
        {m.consent_text()} <Link to="/privacy">{m.consent_privacy()}</Link>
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
    </aside>
  )
}
