import type { CSSProperties } from 'react'
import { useEffect, useRef } from 'react'

export interface RevealHooks<T> {
  /** Called once the figure is in its start state, before it plays. */
  onArm?: (el: T) => void
  /** Called as the figure starts to play. */
  onPlay?: (el: T) => void
  /** Called when the component goes away, to put back what `onArm` changed. */
  onReset?: (el: T) => void
}

/**
 * Plays a figure's entrance once, the first time it scrolls into view. The server renders
 * the finished figure, so it reads right without JavaScript. Only a figure that is off
 * screen at load, for a visitor who allows motion, gets `data-enter="armed"` (its start
 * state in styles.css) and then `"play"`. One already in view never flashes back to empty.
 * Once playing, it pauses while off screen or in a hidden tab.
 * `hooks` must keep the same identity between renders: define it outside the component.
 */
export function useReveal<T extends HTMLElement>(hooks?: RevealHooks<T>) {
  const ref = useRef<T | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    const box = el.getBoundingClientRect()
    if (box.top < innerHeight && box.bottom > 0) {
      return
    }
    el.dataset.enter = 'armed'
    hooks?.onArm?.(el)
    // While it plays, the figure's transitions pause when it leaves the window or the tab
    // is hidden, so a long scene such as AppMock is not over before the reader is back.
    // It stops watching once they end; an endless one, such as a working ring, keeps it on.
    let inView = true
    const hold = () => {
      const running = el.getAnimations({ subtree: true })
      if (running.length === 0) {
        stopHolding()
        return
      }
      const go = inView && document.visibilityState === 'visible'
      for (const animation of running) {
        if (go) {
          animation.play()
        } else {
          animation.pause()
        }
      }
    }
    const watch = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting)
      hold()
    })
    const stopHolding = () => {
      watch.disconnect()
      document.removeEventListener('visibilitychange', hold)
    }
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) {
          return
        }
        seen.disconnect()
        el.dataset.enter = 'play'
        hooks?.onPlay?.(el)
        watch.observe(el)
        document.addEventListener('visibilitychange', hold)
      },
      // Plays once the figure is a fifth of the way up the window, so it is seen playing.
      { rootMargin: '0px 0px -20% 0px' }
    )
    seen.observe(el)
    return () => {
      seen.disconnect()
      stopHolding()
      delete el.dataset.enter
      hooks?.onReset?.(el)
    }
  }, [hooks])
  return ref
}

/** `--i` for a row's place in a staggered entrance. */
export const order = (i: number) => ({ '--i': i }) as CSSProperties
