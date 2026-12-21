import { createFileRoute } from '@tanstack/react-router'
import { indexNowKey } from '#/indexnow'

// The IndexNow key file: https://www.indexnow.org/documentation. It holds the key and
// nothing else, as plain text. src/indexnow.test.ts checks that this file's name is the key.
const headers = {
  'content-type': 'text/plain; charset=utf-8',
  'cache-control': 'public, max-age=3600',
}

export const Route = createFileRoute('/f038a69eebaf4d35e14e20aa7949daa2.txt')({
  server: {
    handlers: {
      GET: () => new Response(indexNowKey, { headers }),
      HEAD: () => new Response(null, { headers }),
    },
  },
})
