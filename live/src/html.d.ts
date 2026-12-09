// Wrangler bundles .html files as text (the "rules" in live/wrangler.config.ts).
declare module '*.html' {
  const text: string
  export default text
}
