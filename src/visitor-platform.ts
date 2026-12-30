import type { Platform } from './site.ts'

/** A platform's name in an attribute: `data-platform` on `<html>`, `data-for` on a control. */
export const platformSlugs = {
  Linux: 'linux',
  'Linux arm64': 'linux-arm64',
  Windows: 'windows',
  macOS: 'macos',
} as const satisfies Record<Platform, string>

/**
 * Runs in the head, before the first paint: it writes the visitor's system on `<html>`, and
 * CSS then shows the download and the install line that suit it (`[data-for]` in
 * styles.css). The server can't see the system, and without JavaScript the page shows Linux.
 * iPads also say "Macintosh"; touch support tells them apart. Firefox says "Linux aarch64".
 * Chrome always says x86_64, so arm64 there gets the x86_64 download.
 */
export const PLATFORM_SCRIPT = `(function(){var u=navigator.userAgent,p='linux';if(/Macintosh/.test(u)&&navigator.maxTouchPoints<2)p='macos';else if(/Windows NT/.test(u))p='windows';else if(/Linux (?:aarch64|arm64)/.test(u))p='linux-arm64';document.documentElement.dataset.platform=p})()`

/** The visitor's system as the head script found it. Only the browser knows it. */
export function visitorPlatform(): Platform {
  const slug = document.documentElement.dataset.platform
  const found = Object.entries(platformSlugs).find(([, value]) => value === slug)
  return (found?.[0] as Platform | undefined) ?? 'Linux'
}
