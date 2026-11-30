import { createFileRoute, redirect } from '@tanstack/react-router'

// The talk's poll moved to demo.arakun.dev, served by the arakun-live Worker
// (live/src/demo.ts). Old QR codes and links still point here.
export const Route = createFileRoute('/vote/')({
  beforeLoad: () => {
    throw redirect({ href: 'https://demo.arakun.dev', statusCode: 302 })
  },
})
