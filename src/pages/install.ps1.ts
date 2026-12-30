import type { APIRoute } from 'astro'
import { countInstall } from '#/download-counts'
import { head, INSTALLERS, installer } from '#/installer'

// `irm https://arakun.ai/install.ps1 | iex` (see src/installer.ts).
export const GET: APIRoute = ({ request }) => {
  countInstall(request, 'ps1')
  return installer(INSTALLERS.ps1, new URL(request.url).origin)
}

export const HEAD: APIRoute = () => head(INSTALLERS.ps1)
