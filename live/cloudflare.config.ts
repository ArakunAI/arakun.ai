/**
 * arakun-live: the realtime poll behind arakun.ai/vote (live/README.md).
 * A separate Worker from the site, so the site's deploy and domains never change for it.
 * https://developers.cloudflare.com/cf/projects/cloudflare-config/
 */
import { bindings, defineConfig, exports, triggers } from 'cf/config'

export default defineConfig(({ mode }) => ({
  worker: {
    name: 'arakun-live',
    compatibilityDate: '2026-11-13',
    entrypoint: 'src/index.ts',
    // Without --mode the deploy is the preview: arakun-live.<account>.workers.dev, no
    // route on arakun.ai. `--mode production` adds the routes. A route runs in front of
    // the site's custom domain, so only /live/* reaches this Worker and the rest of
    // arakun.ai stays with arakun-website. Once the routes are on, deploy with
    // `--mode production` only, so a preview deploy never drops them.
    workersDev: true,
    observability: { enabled: true, headSamplingRate: 1 },
    triggers:
      mode === 'production'
        ? [
            // arakun.ai/vote/admin reaches the poll at /live on its own origin (src/live.ts).
            triggers.fetch({ pattern: 'arakun.ai/live/*', zone: 'arakun.ai' }),
            triggers.fetch({ pattern: 'arakun.dev/live/*', zone: 'arakun.dev' }),
            // The Demo Day talk (src/demo.ts): audience page, deck, OBS overlay and API.
            // A route, not a custom domain: the cloud Worker (ArakunAI/arakun, cloud/) has
            // the route *.arakun.dev/*, and routes run before custom domains. The more
            // specific pattern wins, as for admin.arakun.dev and artifacts.arakun.dev. The
            // zone's wildcard DNS record already points the name at Cloudflare.
            triggers.fetch({ pattern: 'demo.arakun.dev/*', zone: 'arakun.dev' }),
          ]
        : [],
    env: {
      // The Demo Day deck (demo/deck.html) is bundled as a string and served at
      // /live/demo/deck. "true" while a talk is on; otherwise demo.arakun.dev says there
      // is no demo.
      DEMO_OPEN: bindings.text('false'),
      POLL: bindings.durableObject({ worker: 'arakun-live', exportName: 'Poll' }),
      DEMO: bindings.durableObject({ worker: 'arakun-live', exportName: 'DemoDay' }),
    },
    // Replaces Wrangler's migrations (v1 Poll, v2 DemoDay): both classes are live, on SQLite.
    exports: {
      Poll: exports.durableObject({ storage: 'sqlite' }),
      DemoDay: exports.durableObject({ storage: 'sqlite' }),
    },
  },
}))
