import type { APIRoute } from 'astro'
import { indexNowKey } from '#/indexnow'

// The IndexNow key file: https://www.indexnow.org/documentation. It holds the key and
// nothing else, as plain text. src/indexnow.test.ts checks that this file's name is the key.
const headers = {
  'content-type': 'text/plain; charset=utf-8',
  'cache-control': 'public, max-age=3600',
}

export const GET: APIRoute = () => new Response(indexNowKey, { headers })

export const HEAD: APIRoute = () => new Response(null, { headers })
