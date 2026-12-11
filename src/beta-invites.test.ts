import assert from 'node:assert/strict'
import { test } from 'node:test'
import { betaInvites, findInvite, parseBetaInput } from './beta-invites.ts'
import { InputError } from './input-error.ts'

test('a code we never handed out finds no community', async () => {
  assert.equal(await findInvite(''), null)
  assert.equal(await findInvite('posthog'), null)
  assert.equal(await findInvite('x'.repeat(500)), null)
})

test('the hash itself is not a code', async () => {
  const found = await Promise.all(Object.keys(betaInvites).map(findInvite))
  assert.deepEqual(
    found,
    found.map(() => null)
  )
})

test('names inherited from Object are not hashes', async () => {
  assert.equal(await findInvite('constructor'), null)
})

const EMAIL = /email/u
const COMPUTER = /computer/u
const GITHUB = /GitHub/u

const valid = {
  code: ' abc ',
  email: ' Ada@Example.com ',
  github: '@ada-l',
  platforms: ['macOS', 'BeOS', 'macOS'],
  tracks: ['app', 'cloud', 'nope'],
  note: 'x'.repeat(600),
  website: '',
}

test('a signup is cleaned up', () => {
  const input = parseBetaInput(valid)
  assert.equal(input.code, 'abc')
  assert.equal(input.email, 'ada@example.com')
  assert.equal(input.github, 'ada-l')
  assert.deepEqual(input.platforms, ['macOS'])
  assert.deepEqual(input.tracks, ['app', 'cloud'])
  assert.equal(input.note.length, 500)
})

test('a signup needs an email and a computer', () => {
  assert.throws(() => parseBetaInput({ ...valid, email: 'nope' }), EMAIL)
  assert.throws(() => parseBetaInput({ ...valid, platforms: [] }), COMPUTER)
  assert.throws(() => parseBetaInput({ ...valid, github: 'not a name' }), GITHUB)
})

test('a turned-down answer is an InputError, so PostHog skips it', () => {
  assert.throws(() => parseBetaInput({ email: 'nope' }), InputError)
})
