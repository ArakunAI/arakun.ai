import type { APIRoute } from 'astro'
import { countInstall } from '#/download-counts'
import { head, INSTALLERS, installer } from '#/installer'

// `curl -fsSL https://arakun.ai/install | sh` (see src/installer.ts).
export const GET: APIRoute = ({ request }) => {
  countInstall(request, 'sh')
  return installer(INSTALLERS.sh, new URL(request.url).origin)
}

export const HEAD: APIRoute = () => head(INSTALLERS.sh)
