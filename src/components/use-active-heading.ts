import { useEffect, useState } from 'react'

/**
 * The id of the heading or section being read: the last one that has passed the top fifth
 * of the screen. At the end of the page it is the last one, which may never get that high.
 * It is worked out on scroll, not by watching headings cross a line, so a fast scroll can't
 * skip one.
 */
export function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState(ids[0])
  // Callers build the list as they render, so the effect follows its content.
  const key = ids.join(' ')
  useEffect(() => {
    const headings = key
      .split(' ')
      .filter(Boolean)
      .map((id) => document.querySelector<HTMLElement>(`#${CSS.escape(id)}`))
      .filter((el): el is HTMLElement => el !== null)
    let frame = 0
    const update = () => {
      frame = 0
      const atEnd =
        scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2
      const line = innerHeight / 5
      const passed = headings.filter((el) => el.getBoundingClientRect().top <= line)
      const current = atEnd ? headings.at(-1) : passed.at(-1)
      setActive((current ?? headings[0])?.id)
    }
    const onScroll = () => {
      frame ||= requestAnimationFrame(update)
    }
    update()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [key])
  return active
}
