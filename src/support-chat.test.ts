import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ChatMessage, Saved } from './support-chat.ts'
import { contactFor, linkParts, merge } from './support-chat.ts'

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
