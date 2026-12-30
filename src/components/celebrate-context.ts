import type { Tone } from './session-row'

/**
 * Shows a toast under a control and throws a burst of characters from it.
 * Its own module, so the buttons in ui.tsx can use it while Celebrate.tsx
 * renders the toast with ui.tsx's SessionRow, without an import cycle. It also keeps the
 * toast's code out of the page until a visitor first presses such a button.
 */
export type Celebrate = (
  anchor: HTMLElement,
  toast: { text: string; label: string; tone: Tone },
  bits: number
) => void

export const celebrate: Celebrate = (anchor, toast, bits) => {
  import('./Celebrate').then((module) => module.celebrate(anchor, toast, bits))
}

export const useCelebrate = () => celebrate
