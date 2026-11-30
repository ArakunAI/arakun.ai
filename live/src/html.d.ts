// Wrangler bundles .html files as text (the "rules" in live/wrangler.jsonc).
declare module '*.html' {
  const text: string
  export default text
}
