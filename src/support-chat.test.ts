import assert from 'node:assert/strict'
import type { TestContext } from 'node:test'
import { test } from 'node:test'
import type { ChatMessage, ReadMark, Saved } from './support-chat.ts'
import {
  contactFor,
  LEFT_TICKET,
  linkParts,
  merge,
  RateLimited,
  supsysApi,
} from './support-chat.ts'

const message = (id: string, at: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  content: id,
  author_type: 'human',
  created_at: at,
  ...extra,
})

test('new messages merge in by id, oldest first', () => {
  const list = [message('a', '2026-12-01T10:00:00Z'), message('b', '2026-12-01T10:01:00Z')]
  const merged = merge(list, [
    message('c', '2026-12-01T10:00:30Z'),
    message('b', '2026-12-01T10:01:00Z', { content: 'edited' }),
  ])
  assert.deepEqual(
    merged.map((m) => m.id),
    ['a', 'c', 'b']
  )
  assert.equal(merged.at(-1)?.content, 'edited')
})

test('internal notes never show', () => {
  const merged = merge([], [message('note', '2026-12-01T10:00:00Z', { is_private: true })])
  assert.deepEqual(merged, [])
})

test('web links in an answer become links, without the full stop after them', () => {
  assert.deepEqual(linkParts('See https://arakun.ai/docs/install. Then restart.'), [
    { text: 'See ' },
    { text: 'https://arakun.ai/docs/install', href: 'https://arakun.ai/docs/install' },
    { text: '. Then restart.' },
  ])
})

test('text with no link stays one part, and other schemes stay text', () => {
  assert.deepEqual(linkParts('javascript:alert(1)'), [{ text: 'javascript:alert(1)' }])
  assert.deepEqual(linkParts('Plain words'), [{ text: 'Plain words' }])
})

const saved = (contact: Pick<Saved, 'name' | 'email'>): Saved => ({
  session: 's',
  distinctId: 'd',
  ticket: null,
  ...contact,
})

test('a name and email the visitor typed win over the ones this browser kept', () => {
  // A conversation from before we asked for a name kept only an email.
  const kept = saved({ name: null, email: 'old@example.com' })
  assert.deepEqual(contactFor(kept, { name: 'Ada', email: 'new@example.com' }), {
    name: 'Ada',
    email: 'new@example.com',
  })
})

test('without a form to fill in, the kept name and email go along', () => {
  const kept = saved({ name: 'Ada', email: 'ada@example.com' })
  assert.deepEqual(contactFor(kept, null), { name: 'Ada', email: 'ada@example.com' })
  assert.deepEqual(contactFor(null, null), { name: null, email: null })
})

// Our own support system (supsysApi): a live chat while a person is online, a ticket when
// nobody is.

const ANSWERED_404 = /answered 404/u

interface Posted {
  action: string
  body: Record<string, unknown>
}

/** Stands in for Supsys: records each post and answers what `answer` gives for it. */
function supsys(t: TestContext, answer: (post: Posted) => unknown | Response) {
  const posts: Posted[] = []
  t.mock.method(globalThis, 'fetch', (input: string, init: RequestInit) => {
    const post = {
      action: new URL(input).pathname.replace('/api/chat/', ''),
      body: JSON.parse(String(init.body)) as Record<string, unknown>,
    }
    posts.push(post)
    const answered = answer(post)
    return Promise.resolve(answered instanceof Response ? answered : Response.json(answered))
  })
  return posts
}

const marks = (): ReadMark => {
  const kept = new Map<string, string>()
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) }
}

const live = (id: string, from: 'visitor' | 'team', at: string, name: string | null = null) => ({
  id,
  from,
  name,
  text: id,
  at,
})

const first = { session: 's', distinctId: 'd', ticket: null, name: 'Ada', email: 'ada@example.com' }

test('the first message opens a live chat when a person is online', async (t) => {
  const posts = supsys(t, ({ action }) =>
    action === 'status'
      ? { online: true }
      : {
          ok: true,
          token: 'cv_1.abc',
          page: {
            agent: 'Rae',
            open: true,
            messages: [live('m1', 'visitor', '2026-12-05T10:00:00Z')],
          },
        }
  )
  const api = supsysApi('https://support.arakun.ai/', marks())
  assert.equal(await api.online?.(), true)
  const sent = await api.send({ ...first, message: 'It will not open' })
  assert.deepEqual(sent, {
    ticket_id: 'cv_1.abc',
    message_id: 'm1',
    ticket_status: 'new',
    created_at: '2026-12-05T10:00:00Z',
  })
  assert.deepEqual(posts.at(-1), {
    action: 'start',
    body: { email: 'ada@example.com', name: 'Ada', message: 'It will not open' },
  })
})

test('with nobody online the message becomes a ticket, answered by email', async (t) => {
  const posts = supsys(t, ({ action }) =>
    action === 'start' ? { ok: false, code: 'offline' } : { ok: true }
  )
  const api = supsysApi('https://support.arakun.ai', marks())
  const sent = await api.send({ ...first, message: 'Hello' })
  assert.equal(sent.ticket_id, LEFT_TICKET)
  assert.equal(sent.by_email, true)
  assert.deepEqual(
    posts.map((post) => post.action),
    ['start', 'ticket']
  )
  // Nothing stands behind a ticket left this way: reading it asks nobody.
  const page = await api.messages('s', LEFT_TICKET)
  assert.equal(page.by_email, true)
  assert.equal(posts.length, 2)
  // The next message starts over rather than writing to a chat that is not there.
  await api.send({ ...first, ticket: LEFT_TICKET, message: 'Again' })
  assert.equal(posts.at(-2)?.action, 'start')
})

test("the team's answers show with their name, and count as unread until the chat is read", async (t) => {
  const posts = supsys(t, () => ({
    agent: 'Rae',
    open: true,
    messages: [
      live('m1', 'visitor', '2026-12-05T10:00:00Z'),
      live('m2', 'team', '2999-01-01T00:00:00Z', 'Rae'),
    ],
  }))
  const api = supsysApi('https://support.arakun.ai', marks())
  const page = await api.messages('s', 'cv_1.abc')
  assert.deepEqual(
    page.messages.map((m) => [m.id, m.author_type, m.author_name]),
    [
      ['m1', 'customer', undefined],
      ['m2', 'human', 'Rae'],
    ]
  )
  assert.equal(page.unread_count, 1)
  assert.deepEqual(posts[0], { action: 'messages', body: { token: 'cv_1.abc' } })
  await api.send({ ...first, ticket: 'cv_1.abc', message: 'Thanks' })
  assert.deepEqual(posts.at(-1), {
    action: 'send',
    body: { token: 'cv_1.abc', message: 'Thanks' },
  })
})

test('a closed chat reads as solved, and a refusal or a slow-down is an error', async (t) => {
  let status = 200
  supsys(t, () =>
    status === 200
      ? { agent: null, open: false, messages: [] }
      : Response.json({ error: 'busy' }, { status })
  )
  const api = supsysApi('https://support.arakun.ai', marks())
  assert.equal((await api.messages('s', 'cv_1.abc')).ticket_status, 'resolved')
  status = 429
  await assert.rejects(api.messages('s', 'cv_1.abc'), RateLimited)
  status = 404
  await assert.rejects(api.messages('s', 'cv_1.abc'), ANSWERED_404)
})
