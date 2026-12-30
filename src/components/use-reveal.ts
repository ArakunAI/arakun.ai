import type { CSSProperties } from 'react'
import { useEffect, useRef } from 'react'
import type { RevealHooks } from '#/reveal'
import { reveal } from '#/reveal'

export type { RevealHooks } from '#/reveal'

/**
 * `reveal` (src/reveal.ts) for a figure React renders in the browser. A figure in plain
 * HTML has `data-entrance` instead, and the site's script plays it.
 * `hooks` must keep the same identity between renders: define it outside the component.
 */
export function useReveal<T extends HTMLElement>(hooks?: RevealHooks<T>) {
  const ref = useRef<T | null>(null)
  useEffect(() => (ref.current ? reveal(ref.current, hooks) : undefined), [hooks])
  return ref
}

/** `--i` for a row's place in a staggered entrance. */
export const order = (i: number) => ({ '--i': i }) as CSSProperties
