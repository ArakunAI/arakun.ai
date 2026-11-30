import { createFileRoute } from '@tanstack/react-router'
import { countDownload } from '#/download-counts'
import { downloadRedirect as redirect, releaseDownload } from '#/download-links'
import { site } from '#/site'

/**
 * `/dl/release/v0.34.0/arakun-v0.34.0-linux-x86_64.tar.gz`: the archive the install
 * scripts download (src/installer.ts points them here). Counts it, then sends the
 * script on to the same file on GitHub, which the script checks against the release's
 * signed checksums as before.
 */
function target(version: string, asset: string) {
  const download = releaseDownload(version, asset)
  return download ? { download, url: `${site.releasesUrl}/download/${version}/${asset}` } : null
}

const notFound = () => new Response('Not found\n', { status: 404 })

export const Route = createFileRoute('/dl/release/$version/$file')({
  server: {
    handlers: {
      GET: ({ params, request }) => {
        const found = target(params.version, params.file)
        if (!found) {
          return notFound()
        }
        countDownload(request, { ...found.download, asset: params.file }, 'install script')
        return redirect(found.url)
      },
      HEAD: ({ params }) => {
        const found = target(params.version, params.file)
        return found ? redirect(found.url) : notFound()
      },
    },
  },
})
