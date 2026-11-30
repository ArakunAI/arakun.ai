import { createFileRoute } from '@tanstack/react-router'
import { countInstall } from '#/download-counts'
import { head, INSTALLERS, installer } from '#/installer'

// `irm https://arakun.dev/install.ps1 | iex` (see src/installer.ts).
export const Route = createFileRoute('/install.ps1')({
  server: {
    handlers: {
      GET: ({ request }) => {
        countInstall(request, 'ps1')
        return installer(INSTALLERS.ps1, new URL(request.url).origin)
      },
      HEAD: () => head(INSTALLERS.ps1),
    },
  },
})
