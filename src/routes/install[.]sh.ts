import { createFileRoute } from '@tanstack/react-router'
import { countInstall } from '#/download-counts'
import { head, INSTALLERS, installer } from '#/installer'

// The same script as /install, under its file name (see src/installer.ts).
export const Route = createFileRoute('/install.sh')({
  server: {
    handlers: {
      GET: ({ request }) => {
        countInstall(request, 'sh')
        return installer(INSTALLERS.sh, new URL(request.url).origin)
      },
      HEAD: () => head(INSTALLERS.sh),
    },
  },
})
