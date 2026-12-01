import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ChatMessage } from './support-chat.ts'
import { linkParts, merge } from './support-chat.ts'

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
  assert.deepEqual(linkParts('See https://arakun.dev/docs/install. Then restart.'), [
    { text: 'See ' },
    { text: 'https://arakun.dev/docs/install', href: 'https://arakun.dev/docs/install' },
    { text: '. Then restart.' },
  ])
})

test('text with no link stays one part, and other schemes stay text', () => {
  assert.deepEqual(linkParts('javascript:alert(1)'), [{ text: 'javascript:alert(1)' }])
  assert.deepEqual(linkParts('Plain words'), [{ text: 'Plain words' }])
})
