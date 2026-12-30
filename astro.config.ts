import cloudflare from '@astrojs/cloudflare'
import react from '@astrojs/react'
import { paraglideVitePlugin } from '@inlang/paraglide-js'
import { defineConfig } from 'astro/config'
import { blog } from './vite/blog.ts'
import { ogCards } from './vite/og.ts'

export default defineConfig({
  // Every page is rendered per request: each one shows the latest release from GitHub,
  // and the redirects by host, country and cookie (src/middleware.ts) must run each time.
  // See agents/adr/0007-move-the-site-to-astro.md.
  output: 'server',
  // No image is resized on the Worker, and no page keeps a session, so the adapter adds
  // neither an Images nor a KV binding.
  adapter: cloudflare({ imageService: 'passthrough' }),
  session: false,
  // The preview deploy (.github/workflows/preview.yml) looks for the Worker at this name.
  build: { serverEntry: 'index.js' },
  integrations: [react()],
  devToolbar: { enabled: false },
  server: { port: 3000 },
  vite: {
    plugins: [
      // messages/<language>.json to message functions in src/paraglide. src/i18n.ts tells
      // them the language, so they need no strategy of their own.
      paraglideVitePlugin({
        project: './project.inlang',
        outdir: './src/paraglide',
        strategy: ['baseLocale'],
        emitTsDeclarations: true,
      }),
      blog(),
      ogCards(),
    ],
  },
})
