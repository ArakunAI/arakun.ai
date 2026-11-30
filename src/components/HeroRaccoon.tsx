import { useEffect, useRef, useState } from 'react'
import { MOOD_EVENT } from './Celebrate'
import { HERO_EVENT } from './chrome'
import { RaccoonSvg, Snore } from './raccoon-art'

type Mood = 'enter' | 'awake' | 'asleep' | 'wink' | 'hello' | 'happy'

const SLEEP_AFTER = 9000
const HOLD: Partial<Record<Mood, number>> = { wink: 520, hello: 1150, happy: 1000 }
/** How long the entrance in styles.css takes: the rise, then the eyes opening. */
const ENTER = 2200

/**
 * The mascot on the Dynamic Island in the home hero's demo (`HeroDemo`), drawn in layers
 * so it can move.
 * Fur, mask, nose and eyes shift at different depths toward the pointer.
 * It rises into the hero on load and opens its eyes, then blinks, ducks and
 * peeks on the first pointer move after that, winks on click,
 * hops when something is celebrated and sleeps after 9 s without movement.
 * The dotted sky behind it lights up around the pointer (see `.hero .lit`).
 * While it is on screen the small raccoon in the top bar steps out (see `SiteNav`).
 */
export function HeroRaccoon() {
  const root = useRef<HTMLDivElement>(null)
  const [mood, setMood] = useState<Mood>('enter')

  useEffect(() => {
    const el = root.current
    const svg = el?.querySelector('svg')
    if (!(el && svg)) {
      return
    }
    const hero = el.closest<HTMLElement>('.hero')
    let target = { x: 0, y: 0 }
    let now = { x: 0, y: 0 }
    let greeted = false
    let entering = true
    const entered = setTimeout(() => {
      entering = false
      setMood((m) => (m === 'enter' ? 'awake' : m))
    }, ENTER)
    let sleep: ReturnType<typeof setTimeout>
    let back: ReturnType<typeof setTimeout>
    let frame = 0

    const show = (next: Mood) => {
      setMood(next)
      clearTimeout(back)
      const hold = HOLD[next]
      if (hold) {
        back = setTimeout(() => setMood('awake'), hold)
      }
    }
    const wake = () => {
      setMood((m) => (m === 'asleep' ? 'awake' : m))
      clearTimeout(sleep)
      sleep = setTimeout(() => setMood('asleep'), SLEEP_AFTER)
    }
    const move = (e: PointerEvent) => {
      if (!(greeted || entering)) {
        greeted = true
        show('hello')
      }
      const box = svg.getBoundingClientRect()
      const dx = e.clientX - (box.left + box.width / 2)
      const dy = e.clientY - (box.top + box.height * 0.55)
      const dist = Math.hypot(dx, dy) || 1
      const pull = Math.min(1, dist / 420)
      target = { x: (dx / dist) * pull, y: (dy / dist) * pull }
      if (hero) {
        const area = hero.getBoundingClientRect()
        hero.style.setProperty('--mx', `${e.clientX - area.left}px`)
        hero.style.setProperty('--my', `${e.clientY - area.top}px`)
        hero.style.setProperty('--lit', '1')
      }
      wake()
    }
    const leave = () => {
      target = { x: 0, y: 0 }
      hero?.style.setProperty('--lit', '0')
    }
    const click = () => {
      show('wink')
      wake()
    }
    const asked = (e: Event) => {
      show((e as CustomEvent<Mood>).detail)
      wake()
    }
    const tick = () => {
      now = { x: now.x + (target.x - now.x) * 0.12, y: now.y + (target.y - now.y) * 0.12 }
      el.style.setProperty('--px', now.x.toFixed(3))
      el.style.setProperty('--py', now.y.toFixed(3))
      frame = requestAnimationFrame(tick)
    }

    const tell = (inView: boolean) => dispatchEvent(new CustomEvent(HERO_EVENT, { detail: inView }))
    const seen = new IntersectionObserver(([entry]) => tell(entry.isIntersecting), {
      // Count it as gone once it is behind the top bar.
      rootMargin: '-72px 0px 0px 0px',
    })
    seen.observe(el)

    addEventListener('pointermove', move)
    addEventListener(MOOD_EVENT, asked)
    document.documentElement.addEventListener('pointerleave', leave)
    el.addEventListener('click', click)
    frame = requestAnimationFrame(tick)
    wake()
    return () => {
      seen.disconnect()
      tell(false)
      removeEventListener('pointermove', move)
      removeEventListener(MOOD_EVENT, asked)
      document.documentElement.removeEventListener('pointerleave', leave)
      el.removeEventListener('click', click)
      cancelAnimationFrame(frame)
      clearTimeout(sleep)
      clearTimeout(back)
      clearTimeout(entered)
    }
  }, [])

  return (
    <div aria-label="The Arakun raccoon" className="rk" data-mood={mood} ref={root} role="img">
      <RaccoonSvg />
      <Snore />
    </div>
  )
}
