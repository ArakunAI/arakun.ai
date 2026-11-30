import { useEffect, useRef, useState } from 'react'
import { MOOD_EVENT } from './Celebrate'
import { HERO_EVENT } from './chrome'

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
      <RaccoonArt />
      <span aria-hidden="true" className="zz">
        <i>z</i>
        <i>z</i>
        <i>z</i>
      </span>
    </div>
  )
}

/** The layered drawing, shared with the raccoon that peeks over the demo window. */
export function RaccoonArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 178.54 137.16">
      <path
        className="fur"
        d="M89.27,7.25c-7.93.01-15.83,1.36-23.35,3.88-2.27.76-4.56,1.6-6.72,2.63-.46.21-2.17,1.3-2.7,1.24-.33-.03-4.58-4.25-5.6-5.13C44.28,4.19,31.35-3.19,22.61,1.48c-8.48,4.53-8.76,15.75-6.91,24.01.81,3.62,2.09,7.09,3.58,10.47.31.7,3.19,5.96,3.18,6.01-.13.66-2.52,4.68-2.8,5.23-2.91,5.77-5.62,13.89-9.91,18.55-2.12,2.31-4.38,4.28-7.2,5.63-.39.19-1.78.48-1.91.99-.06.25.17.64.25.85,1.01,2.75,4.74,3.8,4.6,6.72C5.34,83.11-.04,84.73,0,85.43c.05.99.46,1.98.78,2.91,1.29,3.81,3.17,7.25,5.25,10.67,2.94,4.81,11.01,13.25,11.19,13.41.67.63,1.45,1.25,2.17,1.84.98.79,2.12,1.47,3.15,2.24,6.66,5.03,13.69,9.02,21.46,12.1.32.13,1.36.62,1.62.68.54.15,1.07.4,1.59.59,13.5,5.03,27.68,7.16,42.06,7.29,14.38-.13,28.56-2.26,42.06-7.29.52-.19,1.05-.44,1.59-.59.26-.06,1.3-.55,1.62-.68,7.77-3.08,14.8-7.07,21.46-12.1,1.03-.77,2.17-1.45,3.15-2.24.72-.59,1.5-1.21,2.17-1.84.18-.16,8.25-8.6,11.19-13.41,2.08-3.42,3.96-6.86,5.25-10.67.32-.93.73-1.92.78-2.91.04-.7-5.34-2.32-5.49-5.49-.14-2.92,3.59-3.97,4.6-6.72.08-.21.31-.6.25-.85-.13-.51-1.52-.8-1.91-.99-2.82-1.35-5.08-3.32-7.2-5.63-4.29-4.66-7-12.78-9.91-18.55-.28-.55-2.67-4.57-2.8-5.23,0-.05,2.87-5.31,3.18-6.01,1.49-3.38,2.77-6.85,3.58-10.47,1.85-8.26,1.57-19.48-6.91-24.01-8.74-4.67-21.67,2.71-28.29,8.39-1.02.88-5.27,5.1-5.6,5.13-.53.06-2.24-1.03-2.7-1.24-2.16-1.03-4.45-1.87-6.72-2.63-7.52-2.52-15.42-3.87-23.35-3.88Z"
      />
      <path
        className="ink"
        d="M25.61,35.14c-.52-.99-.8-1.52-.84-1.6-1.52-3.44-2.59-6.56-3.22-9.36-2.04-9.13-.75-14.93,3.89-17.41,2.32-1.24,5.64-1.03,9.97.63,4.08,1.56,7.94,3.9,11.57,7.01.17.15.78.73,1.83,1.73.76.72,1.47,1.36,2.13,1.93-6.38,8.29-14.82,13.98-25.33,17.07Z"
      />
      <path
        className="ink"
        d="M127.6,18.06c.66-.56,1.37-1.2,2.13-1.92,1.05-1,1.65-1.58,1.82-1.72,3.63-3.12,7.5-5.46,11.58-7.02,4.33-1.66,7.65-1.87,9.97-.63,4.64,2.48,5.93,8.28,3.88,17.41-.62,2.8-1.69,5.91-3.21,9.35-.03.08-.32.62-.84,1.61-10.51-3.09-18.96-8.78-25.33-17.08Z"
      />
      <path
        className="ink mask"
        d="M162.98,84.57c-.35-.78-.79-1.53-1.23-2.26-4.39-7.33-9.39-13.99-15.81-19.73-7.81-6.98-17.91-12.46-28.64-11.22-4.12.47-8.08,1.86-11.94,3.38-3.29,1.3-6.49,2.76-9.83,3.68-2.55-7.1-4.84-14.64-5.16-22.09-.12-1.21-2.14-1.01-2.2,0-.32,7.47-2.65,14.97-5.21,22.08-3.33-.92-6.51-2.38-9.78-3.67-3.86-1.52-7.82-2.91-11.94-3.38-10.73-1.24-20.83,4.24-28.64,11.22-6.42,5.74-11.42,12.4-15.81,19.73-.44.73-.88,1.48-1.23,2.26-.41.93.89.24,1.29.12,9.91-3.05,17.31,4.95,25.49,8.85,3.23,1.54,6.79,2.34,10.34,2.45.58.02,1.15-.14,1.73-.17,6.25-.33,11.87-2.77,17.3-5.84,5.56-3.14,10.96-6.85,17.56-6.85s12,3.71,17.56,6.85c5.43,3.07,11.05,5.51,17.3,5.84.58.03,1.15.19,1.73.17,3.55-.11,7.11-.91,10.34-2.45,8.18-3.9,15.58-11.9,25.49-8.85.4.12,1.7.81,1.29-.12Z"
      />
      <g className="eyes">
        <rect className="eye" height="25.55" rx="6.04" width="12.09" x="52.3" y="61.67" />
        <rect className="eye eye-r" height="25.55" rx="6.04" width="12.09" x="114.14" y="61.67" />
      </g>
      <path
        className="ink nose"
        d="M99.89,96.42c0,3.27-4.75,8.64-10.62,8.64s-10.62-5.36-10.62-8.64,4.75-5.93,10.62-5.93,10.62,2.65,10.62,5.93Z"
      />
    </svg>
  )
}
