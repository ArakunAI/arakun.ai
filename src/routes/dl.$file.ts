import { createFileRoute } from '@tanstack/react-router'
import { countDownload } from '#/download-counts'
import type { DownloadFile } from '#/download-links'
import { DOWNLOAD_FILES, isDownloadFile, downloadRedirect as redirect } from '#/download-links'
import { latestRelease } from '#/releases'

/**
 * `/dl/linux-x86_64` and the like: counts the download, then sends the visitor to the
 * newest release's file on GitHub (src/download-links.ts says why).
 */
async function target(
  file: string
): Promise<{ file: DownloadFile; url: string; version: string } | null> {
  if (!isDownloadFile(file)) {
    return null
  }
  const latest = await latestRelease()
  const spec = DOWNLOAD_FILES[file]
  const url = spec.kind === 'app' ? latest.downloads[spec.platform] : latest.server[spec.arch]
  return url ? { file, url, version: latest.version } : null
}

export const Route = createFileRoute('/dl/$file')({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const found = await target(params.file)
        // An unknown file, or a release without it: the page that lists what there is.
        if (!found) {
          return redirect('/download')
        }
        countDownload(request, found, 'site')
        return redirect(found.url)
      },
      // A link checker asks without downloading anything: no count.
      HEAD: async ({ params }) => redirect((await target(params.file))?.url ?? '/download'),
    },
  },
})
