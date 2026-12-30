// The clocks on the about page (`LocalTime` in src/components/about.tsx).

const AWAKE_FROM = 7
const AWAKE_UNTIL = 23

function readClock(timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).formatToParts(new Date())
  const hour = Number(parts.find((part) => part.type === 'hour')?.value)
  const minute = parts.find((part) => part.type === 'minute')?.value
  return {
    time: `${String(hour).padStart(2, '0')}:${minute}`,
    awake: hour >= AWAKE_FROM && hour < AWAKE_UNTIL,
  }
}

function show(el: HTMLElement) {
  const { time, awake } = readClock(el.dataset.timeZone ?? 'UTC')
  const text = (awake ? el.dataset.awakeText : el.dataset.asleepText) ?? ''
  el.dataset.awake = String(awake)
  const dot = document.createElement('i')
  dot.setAttribute('aria-hidden', 'true')
  el.replaceChildren(dot, text.replace('{time}', time))
}

const clocks = [...document.querySelectorAll<HTMLElement>('.clock[data-time-zone]')]
const update = () => {
  if (!document.hidden) {
    clocks.forEach(show)
  }
}
update()
setInterval(update, 20_000)
