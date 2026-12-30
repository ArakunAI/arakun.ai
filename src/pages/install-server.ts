import type { APIRoute } from 'astro'
import { countInstall } from '#/download-counts'
import { head, INSTALLERS, installer } from '#/installer'

// `curl -fsSL https://arakun.ai/install-server | sh`: only arakun-server (see src/installer.ts).
export const GET: APIRoute = ({ request }) => {
  countInstall(request, 'server')
  return installer(INSTALLERS.server, new URL(request.url).origin)
}

export const HEAD: APIRoute = () => head(INSTALLERS.server)
