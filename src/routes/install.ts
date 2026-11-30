import { createFileRoute } from '@tanstack/react-router'
import { countInstall } from '#/download-counts'
import { head, INSTALLERS, installer } from '#/installer'

// `curl -fsSL https://arakun.dev/install | sh` (see src/installer.ts).
export const Route = createFileRoute('/install')({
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
