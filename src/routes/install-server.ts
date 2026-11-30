import { createFileRoute } from '@tanstack/react-router'
import { countInstall } from '#/download-counts'
import { head, INSTALLERS, installer } from '#/installer'

// `curl -fsSL https://arakun.dev/install-server | sh`: only arakun-server (see src/installer.ts).
export const Route = createFileRoute('/install-server')({
  server: {
    handlers: {
      GET: ({ request }) => {
        countInstall(request, 'server')
        return installer(INSTALLERS.server, new URL(request.url).origin)
      },
      HEAD: () => head(INSTALLERS.server),
    },
  },
})
