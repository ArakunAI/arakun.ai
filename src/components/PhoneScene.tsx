import { m } from '#/paraglide/messages'
import { AgentLogo } from './app-window'

// The request the hero's Dynamic Island announces, so the page tells one story.
const COMMAND = 'pnpm add -D msw'
const WHERE = 'shortlink · env/quiet-heron'

/**
 * The phone remote's session page: the session, what the agent said, and the phone app's
 * permission card. Allow is a hold there, so a tap in a pocket runs nothing. The text
 * stays English, as the app shows it.
 */
export function PhoneScene() {
  return (
    <div aria-label={m.home_phone_scene({ command: COMMAND })} className="pn" role="img">
      <div className="pn-top">
        <span className="pn-av">
          <AgentLogo agent="codex" size={18} />
        </span>
        <span className="pn-title">
          <b>Fix the flaky upload test</b>
          <span>{WHERE}</span>
        </span>
      </div>
      <div className="pn-talk">
        <p className="pn-user">The upload test fails one run in five. Find out why and fix it.</p>
        <p>
          The test calls the real upload service, and a slow answer times it out. I want to mock
          that call.
        </p>
      </div>
      <div className="pn-perm">
        <div className="pn-perm-h">
          <i />
          <b>Asks permission</b>
          <span>execute</span>
        </div>
        <code>{COMMAND}</code>
        <span className="pn-where">{WHERE}</span>
        <div className="pn-opts">
          <span>Deny</span>
          <span data-main="">Hold to allow</span>
        </div>
      </div>
    </div>
  )
}
