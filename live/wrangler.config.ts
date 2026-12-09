// Build settings for `cf build` and `cf deploy`, which bundle this Worker with Wrangler.
import { defineWranglerConfig } from 'wrangler/experimental-config'

export default defineWranglerConfig({
  // The Demo Day pages (demo/*.html) are bundled as strings (src/html.d.ts).
  rules: [{ type: 'Text', globs: ['**/*.html'], fallthrough: true }],
})
