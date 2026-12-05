import assert from 'node:assert/strict'
import type { TestContext } from 'node:test'
import { test } from 'node:test'
import { portalApi, ticketsSearchOf } from './support-portal.ts'

test('the address keeps a ticket number, a score of 1 to 5 and the link states, and drops the rest', () => {
  assert.deepEqual(ticketsSearchOf({ ticket: '12', rate: '5', opened: 'true', link: 'expired' }), {
    ticket: 12,
    rate: 5,
    opened: true,
    link: 'expired',
  })
  assert.deepEqual(ticketsSearchOf({ ticket: '1.5', rate: '9', opened: 'yes', link: 'gone' }), {
    ticket: undefined,
    rate: undefined,
    opened: undefined,
    link: undefined,
  })
})

interface Call {
  body: unknown
  credentials: string | undefined
  method: string | undefined
  url: string
}

function supsys(t: TestContext, answer: () => Response) {
  const calls: Call[] = []
  t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) => {
    calls.push({
      url,
      method: init.method,
      credentials: init.credentials,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    })
    return Promise.resolve(answer())
  })
  return calls
}

test('every call sends the session cookie, and a write is a JSON post', async (t) => {
  const calls = supsys(t, () => Response.json({ tickets: [] }))
  const api = portalApi('https://support.arakun.ai/')
  assert.deepEqual(await api.tickets(), { ok: true, data: { tickets: [] } })
  await api.ticket(12)
  await api.reply(12, 'Thanks')
  await api.rate(12, 5, 'Fast')
  await api.resend()
  assert.deepEqual(calls, [
    {
      url: 'https://support.arakun.ai/api/help/portal/tickets',
      method: 'GET',
      credentials: 'include',
      body: undefined,
    },
    {
      url: 'https://support.arakun.ai/api/help/portal/ticket?ticket=12',
      method: 'GET',
      credentials: 'include',
      body: undefined,
    },
    {
      url: 'https://support.arakun.ai/api/help/portal/ticket',
      method: 'POST',
      credentials: 'include',
      body: { ticket: 12, text: 'Thanks' },
    },
    {
      url: 'https://support.arakun.ai/api/help/portal/rate',
      method: 'POST',
      credentials: 'include',
      body: { ticket: 12, score: 5, comment: 'Fast' },
    },
    {
      url: 'https://support.arakun.ai/api/help/portal/resend',
      method: 'POST',
      credentials: 'include',
      body: {},
    },
  ])
})

test('a refusal is its status, and a call that never lands is 0', async (t) => {
  supsys(t, () => Response.json({ code: 'sign_in' }, { status: 401 }))
  const api = portalApi('https://support.arakun.ai')
  assert.deepEqual(await api.tickets(), { ok: false, status: 401 })
  t.mock.method(globalThis, 'fetch', () => Promise.reject(new TypeError('down')))
  assert.deepEqual(await api.tickets(), { ok: false, status: 0 })
})
