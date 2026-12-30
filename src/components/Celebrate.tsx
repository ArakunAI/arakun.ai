import { useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import type { Celebrate } from './celebrate-context'
import { MOOD_EVENT } from './hero-event'
import type { Tone } from './session-row'
import { SessionRow } from './session-row'

interface Toast {
  label: string
  left: number
  on: boolean
  text: string
  tone: Tone
  top: number
}

const CHARS = '*#%+=:-'
const COLORS = ['--color-accent-ink', '--color-text', '--color-text-faint', '--color-text']

/** A burst of the characters the app draws its ASCII raccoon with. */
export function burst(anchor: HTMLElement, count: number) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return
  }
  const box = anchor.getBoundingClientRect()
  const cx = box.left + scrollX + box.width / 2
  const cy = box.top + scrollY + box.height / 2
  for (let i = 0; i < count; i += 1) {
    const bit = document.createElement('span')
    bit.className = 'bit'
    bit.textContent = CHARS[i % CHARS.length]
    bit.style.left = `${cx}px`
    bit.style.top = `${cy}px`
    bit.style.fontSize = `${12 + Math.random() * 12}px`
    bit.style.color = `var(${COLORS[i % COLORS.length]})`
    document.body.appendChild(bit)
    const angle = Math.random() * Math.PI * 2
    const speed = 90 + Math.random() * 200
    const x = Math.cos(angle) * speed
    const y = Math.sin(angle) * speed - 90
    const spin = (Math.random() - 0.5) * 540
    bit.animate(
      [
        { transform: 'translate(-50%, -50%)', opacity: 1 },
        {
          transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${spin * 0.6}deg)`,
          opacity: 1,
          offset: 0.55,
        },
        {
          transform: `translate(calc(-50% + ${x * 1.25}px), calc(-50% + ${y + 150}px)) rotate(${spin}deg)`,
          opacity: 0,
        },
      ],
      { duration: 1100 + Math.random() * 700, easing: 'cubic-bezier(.15,.7,.3,1)' }
    ).onfinish = () => bit.remove()
  }
}

// One toast for the page, whichever island asked for it. Islands share no React tree, so
// the toast has a small root of its own, made the first time something is celebrated.
let toast: Toast | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let mounted = false
const listeners = new Set<() => void>()

function setToast(next: Toast | null) {
  toast = next
  for (const listener of listeners) {
    listener()
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function ToastHost() {
  const shown = useSyncExternalStore(
    subscribe,
    () => toast,
    () => null
  )
  if (!shown) {
    return null
  }
  return (
    <div
      className="toast"
      data-on={shown.on}
      role="status"
      style={{ left: shown.left, top: shown.top }}
    >
      <SessionRow label={shown.label} text={shown.text} time="now" tone={shown.tone} />
    </div>
  )
}

/** Shows a toast under a control and throws a burst of characters from it. */
export const celebrate: Celebrate = (anchor, message, bits) => {
  if (!mounted) {
    mounted = true
    const host = document.createElement('div')
    document.body.appendChild(host)
    createRoot(host).render(<ToastHost />)
  }
  const box = anchor.getBoundingClientRect()
  const width = Math.min(400, innerWidth - 32)
  const left = Math.max(16, Math.min(innerWidth - width - 16, box.left + box.width / 2 - width / 2))
  setToast({ ...message, left: left + scrollX, top: box.bottom + scrollY + 12, on: true })
  clearTimeout(timer)
  timer = setTimeout(() => toast && setToast({ ...toast, on: false }), 2600)
  burst(anchor, bits)
  dispatchEvent(new CustomEvent(MOOD_EVENT, { detail: 'happy' }))
}
