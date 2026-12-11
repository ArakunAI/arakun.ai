import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Answer, ToSource } from './docs-answer.ts'
import { applyEvent, askAssistant, sourcePage, tidyAnswer } from './docs-answer.ts'

const toSource: ToSource = (url, title) => {
  const page = sourcePage(url)
  return page ? { path: `/docs/${page.slug}${page.hash}`, title: title ?? page.slug } : undefined
}

const empty: Answer = { question: 'q', text: '', sources: [], done: false }
const line = (event: object) => `data: ${JSON.stringify(event)}`

test('a source on any host points at the same docs page', () => {
  assert.deepEqual(sourcePage('https://docs.arakun.dev/install#check'), {
    slug: 'install',
    hash: '#check',
  })
  assert.deepEqual(sourcePage('https://arakun.ai/docs/install'), { slug: 'install', hash: '' })
  assert.deepEqual(sourcePage('/install/'), { slug: 'install', hash: '' })
  assert.deepEqual(sourcePage('https://arakun.ai/docs'), { slug: 'index', hash: '' })
})

test('text deltas add up, sources come once, and an error is kept', () => {
  let answer = applyEvent(empty, line({ type: 'text-delta', delta: 'Run ' }), toSource)
  answer = applyEvent(answer, line({ type: 'text-delta', delta: '`arakun`.' }), toSource)
  answer = applyEvent(
    answer,
    line({ type: 'source-url', url: '/install', title: 'Install' }),
    toSource
  )
  answer = applyEvent(answer, line({ type: 'source-url', url: '/install' }), toSource)
  answer = applyEvent(answer, 'data: [DONE]', toSource)
  answer = applyEvent(answer, 'data: not json', toSource)
  assert.equal(answer.text, 'Run `arakun`.')
  assert.deepEqual(answer.sources, [{ path: '/docs/install', title: 'Install' }])
  assert.equal(applyEvent(answer, line({ type: 'error', errorText: 'no' }), toSource).error, 'no')
})

const streamOf = (chunks: string[]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(new TextEncoder().encode(chunk))
      }
      controller.close()
    },
  })

test('an answer streams in across chunks, with the thread for a follow-up', async () => {
  const sent: unknown[] = []
  const fetcher = ((_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)))
    const text = `${line({ type: 'text-delta', delta: 'Hel' })}\n${line({ type: 'text-delta', delta: 'lo' })}`
    return Promise.resolve(
      new Response(streamOf([text.slice(0, 20), text.slice(20)]), {
        headers: { 'X-Thread-Id': 't2' },
      })
    )
  }) as typeof fetch
  const updates: Answer[] = []
  const result = await askAssistant({
    question: 'Hi?',
    threadId: 't1',
    fetcher,
    toSource,
    onUpdate: (answer) => updates.push(answer),
  })
  assert.deepEqual(sent, [{ question: 'Hi?', threadId: 't1' }])
  assert.equal(result.answer.text, 'Hello')
  assert.equal(result.answer.done, true)
  assert.equal(result.threadId, 't2')
  assert.equal(updates.at(-1)?.done, true)
})

test('a refusal ends the answer with the server error', async () => {
  const fetcher = (() =>
    Promise.resolve(
      Response.json({ error: 'Too many requests.' }, { status: 429 })
    )) as typeof fetch
  const result = await askAssistant({
    question: 'Hi?',
    fetcher,
    toSource,
    onUpdate: () => undefined,
  })
  assert.equal(result.answer.error, 'Too many requests.')
  assert.equal(result.answer.done, true)
})

test('links to docs pages point here, and suggested pages join the sources', () => {
  const answer = tidyAnswer(
    {
      ...empty,
      text: [
        '1. [Install Arakun](/install) first.',
        '2. See [GitHub](https://github.com/ArakunAI/arakun).',
        '',
        '```suggestions',
        '(Install Arakun)[/install]',
        '(Start a session)[/start-a-session#worktrees]',
        '```',
      ].join('\n'),
      sources: [{ path: '/docs/install', title: 'Install' }],
    },
    toSource
  )
  assert.equal(
    answer.text,
    '1. [Install Arakun](/docs/install) first.\n2. See [GitHub](https://github.com/ArakunAI/arakun).'
  )
  assert.deepEqual(answer.sources, [
    { path: '/docs/install', title: 'Install' },
    { path: '/docs/start-a-session#worktrees', title: 'Start a session' },
  ])
})

test('a suggestions block that is still streaming in stays hidden', () => {
  const text = 'Run `arakun`.\n\n```suggestions\n(Install Arakun)[/ins'
  assert.equal(tidyAnswer({ ...empty, text }, toSource).text, 'Run `arakun`.')
})
