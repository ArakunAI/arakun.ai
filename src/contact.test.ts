import assert from 'node:assert/strict'
import { test } from 'node:test'
import config from '../cloudflare.config.ts'
import {
  CONTACT_FROM,
  contactErrors,
  contactSearchOf,
  destinationOf,
  detailsOf,
  fallbackAddress,
  isListedTopicId,
  listedTopics,
  MAX_MESSAGE,
  mailOf,
  mailRecipients,
  messageRequired,
  parseContact,
  SOURCE,
  scrub,
  scrubKeys,
  supportTicketOf,
  titleOf,
  topics,
} from './contact.ts'
import { InputError } from './input-error.ts'
import { site } from './site.ts'

// A data request's answers ride along on every topic; only the privacy topic reads them.
const base = {
  message: 'It crashes when I open a second tab.',
  email: 'Ann@Example.com',
  kind: 'see',
  areas: ['messages'],
}

test('each topic goes where the form says', () => {
  assert.deepEqual(destinationOf('help', null), { kind: 'support' })
  assert.deepEqual(destinationOf('bug', null), { kind: 'linear', label: 'Bug', team: 'app' })
  assert.deepEqual(destinationOf('feature', null), {
    kind: 'linear',
    label: 'Feature',
    team: 'app',
  })
  // A problem in the docs is the website's, not the app's.
  assert.deepEqual(destinationOf('docs', null), { kind: 'linear', label: 'Bug', team: 'website' })
  assert.deepEqual(destinationOf('sales', null), { kind: 'email', to: site.salesEmail })
  assert.deepEqual(destinationOf('privacy', null), { kind: 'email', to: site.privacyEmail })
  assert.deepEqual(destinationOf('founder', 'rik-visser'), {
    kind: 'email',
    to: site.teamEmails['rik-visser'],
  })
  assert.deepEqual(destinationOf('founder', 'karlo-aldrete'), {
    kind: 'email',
    to: site.teamEmails['karlo-aldrete'],
  })
})

test('a failed message points at the inbox it was meant for', () => {
  assert.equal(fallbackAddress('help', null), site.supportEmail)
  assert.equal(fallbackAddress('bug', null), site.supportEmail)
  assert.equal(fallbackAddress('sales', null), site.salesEmail)
  assert.equal(fallbackAddress('founder', 'rik-visser'), site.teamEmails['rik-visser'])
})

test('the visitor never picks an address', () => {
  const input = parseContact({ ...base, topic: 'sales', to: 'someone@else.com' })
  assert.deepEqual(destinationOf(input.topic, input.founder), {
    kind: 'email',
    to: site.salesEmail,
  })
  // A founder only counts on the founder topic.
  assert.equal(parseContact({ ...base, topic: 'sales', founder: 'rik-visser' }).founder, null)
})

test('it refuses what it cannot send', () => {
  assert.throws(() => parseContact({ ...base, topic: 'nope' }), { message: contactErrors.topic })
  assert.throws(() => parseContact({ ...base, topic: 'founder' }), {
    message: contactErrors.founder,
  })
  assert.throws(() => parseContact({ ...base, topic: 'founder', founder: 'someone' }), {
    message: contactErrors.founder,
  })
  assert.throws(() => parseContact({ ...base, topic: 'help', message: '  ' }), {
    message: contactErrors.message,
  })
  assert.throws(
    () => parseContact({ ...base, topic: 'help', message: 'x'.repeat(MAX_MESSAGE + 1) }),
    { message: contactErrors.long }
  )
  for (const email of ['', 'ann', 'ann@example', 'ann <ann@example.com>', 'a@b.c\nBcc: x@y.z']) {
    assert.throws(() => parseContact({ ...base, topic: 'help', email }), {
      message: contactErrors.email,
    })
  }
})

test('an email is optional only where nobody has to answer', () => {
  for (const topic of topics) {
    const parse = () => parseContact({ ...base, topic: topic.id, founder: 'rik-visser', email: '' })
    if (topic.email === 'required') {
      assert.throws(parse, { message: contactErrors.email }, topic.id)
    } else {
      assert.equal(parse().email, '', topic.id)
    }
  }
  // Optional still means valid when given.
  assert.throws(() => parseContact({ ...base, topic: 'bug', email: 'nope' }), {
    message: contactErrors.email,
  })
})

test('it keeps only the fields the topic asks for', () => {
  const sales = parseContact({
    ...base,
    topic: 'sales',
    name: '  Ann\r\nBcc: x@y.z  ',
    company: 'Acme',
    platform: 'linux',
  })
  assert.equal(sales.email, 'ann@example.com')
  assert.equal(sales.name, 'Ann Bcc: x@y.z')
  assert.equal(sales.company, 'Acme')
  assert.equal(sales.platform, null)

  const bug = parseContact({
    ...base,
    topic: 'bug',
    name: 'Ann',
    company: 'Acme',
    platform: 'linux',
  })
  assert.equal(bug.name, '')
  assert.equal(bug.company, '')
  assert.equal(bug.platform, 'linux')
  assert.equal(parseContact({ ...base, topic: 'bug', platform: 'amiga' }).platform, null)
})

const LINKS_GONE = /See \[link\] and \[link\]/u
const PATHS_GONE = /in \[path\], \[path\] and \[path\]/u

test('the public copy loses links, emails, keys and paths', () => {
  const text = [
    'See https://example.com/a?token=1 and www.example.org',
    'Mail ann@example.com or <bob.smith+x@sub.example.co.uk>',
    'Key sk-ant-api03-abcdefghijklmnop and ghp_abcdefghijklmnopqrstuvwxyz0123',
    'Also lin_api_abcdefghijklmnopqrstuvwxyz and a3f9b2c8d1e7f6a5b4c3d2e1f0a9b8c7d6e5',
    'It is in /home/ann/code/app/src/main.rs, ~/.config/arakun and C:\\Users\\Ann\\app',
  ].join('\n')
  const clean = scrub(text)
  for (const gone of [
    'example.com',
    'example.org',
    'ann@',
    'bob.smith',
    'sk-ant',
    'ghp_',
    'lin_api',
    'a3f9b2c8',
    '/home/ann',
    '.config',
    'Users',
  ]) {
    assert.ok(!clean.includes(gone), `${gone} is still in: ${clean}`)
  }
  assert.match(clean, LINKS_GONE)
  assert.match(clean, PATHS_GONE)
})

test('every message loses keys, and keeps links and ids', () => {
  const text =
    'Key sk-ant-api03-abcdefghijklmnop at https://example.com, id e3a586ae8edc8b3fc6be11dab7f5d204'
  assert.equal(
    scrubKeys(text),
    'Key [key] at https://example.com, id e3a586ae8edc8b3fc6be11dab7f5d204'
  )
})

test('everyday text keeps its words', () => {
  const text = 'Tabs and/or panes break on 10/12/2026 with Claude Code v0.35.0 (TCP/IP is fine).'
  assert.equal(scrub(text), text)
})

test('a title is the first line, short and without secrets', () => {
  assert.equal(titleOf('\n\n  Pin a session  \nMore text', 'x'), 'Pin a session')
  assert.equal(titleOf('Write to me at ann@example.com', 'x'), 'Write to me at [email]')
  assert.equal(titleOf('   ', 'Feature request'), 'Feature request')
  const long = titleOf(`${'word '.repeat(30)}end`, 'x')
  assert.ok(long.length <= 81, long)
  assert.ok(long.endsWith('…'), long)
  assert.ok(!long.includes('wor…'), 'cut at a word')
})

test('the email binding allows exactly the inboxes the form sends to', () => {
  const binding = config.worker.env.CONTACT_EMAIL
  assert.deepEqual(
    [...(binding.allowedDestinationAddresses ?? [])].sort(),
    [...mailRecipients].sort()
  )
  assert.deepEqual(binding.allowedSenderAddresses, [CONTACT_FROM])
})

const PAGE_LINE = /^Page: https:\/\/arakun\.ai\/docs\/crash-reports$/mu

const privacy = { topic: 'privacy', email: 'ann@example.com', message: '' }

test('a data request says what to do and which data it is about', () => {
  const input = parseContact({ ...privacy, kind: 'delete', areas: ['waitlist', 'messages'] })
  assert.deepEqual(input.request, {
    kind: 'delete',
    areas: ['waitlist', 'messages'],
    analyticsId: '',
    telemetryId: '',
  })
  assert.throws(() => parseContact({ ...privacy, areas: ['waitlist'] }), {
    message: contactErrors.kind,
  })
  assert.throws(() => parseContact({ ...privacy, kind: 'delete', areas: [] }), {
    message: contactErrors.areas,
  })
  assert.throws(() => parseContact({ ...privacy, kind: 'delete', areas: ['everything'] }), {
    message: contactErrors.areas,
  })
})

test('leaving a list names only the lists', () => {
  assert.deepEqual(
    parseContact({ ...privacy, kind: 'leave', areas: ['beta', 'waitlist'] }).request?.areas,
    ['waitlist', 'beta']
  )
  assert.throws(() => parseContact({ ...privacy, kind: 'leave', areas: ['analytics'] }), {
    message: contactErrors.areas,
  })
})

test('only a correction needs a message', () => {
  assert.equal(parseContact({ ...privacy, kind: 'see', areas: ['beta'] }).message, '')
  assert.throws(() => parseContact({ ...privacy, kind: 'correct', areas: ['beta'] }), {
    message: contactErrors.message,
  })
})

test('a data request keeps the id that finds each area', () => {
  const analyticsId = '019a8b7c-1d2e-7f30-8a4b-5c6d7e8f9a0b'
  const telemetryId = 'e3a586ae-8edc-4b3f-c6be-11dab7f5d204'
  const both = parseContact({
    ...privacy,
    kind: 'delete',
    areas: ['analytics', 'app'],
    analyticsId,
    telemetryId: `  ${telemetryId}\n`,
  })
  assert.equal(both.request?.analyticsId, analyticsId)
  assert.equal(both.request?.telemetryId, telemetryId)
  // An id for an area the request leaves out is dropped.
  const none = parseContact({
    ...privacy,
    kind: 'delete',
    areas: ['beta'],
    analyticsId,
    telemetryId,
  })
  assert.equal(none.request?.analyticsId, '')
  assert.equal(none.request?.telemetryId, '')
  assert.throws(
    () =>
      parseContact({ ...privacy, kind: 'see', areas: ['app'], telemetryId: 'not an id\nBcc: x' }),
    { message: contactErrors.id }
  )
})

test('a data request reaches the privacy inbox with what it asks, in plain words', () => {
  const mail = mailOf(
    parseContact({
      ...privacy,
      name: 'Ann',
      message: 'Thanks.',
      kind: 'delete',
      areas: ['analytics', 'app', 'beta'],
      analyticsId: 'abc-123',
      telemetryId: 'def-456',
    })
  )
  assert.equal(mail.subject, 'Data request (delete) from Ann')
  for (const line of [
    'Thanks.',
    'Request: Delete it',
    'Data: Site analytics, App reports, The beta list',
    'Analytics id (not checked): abc-123',
    'Telemetry id (not checked): def-456',
    'Email: ann@example.com',
  ]) {
    assert.ok(mail.text.includes(line), `missing "${line}" in:\n${mail.text}`)
  }
})

test('other mail keeps its subject and facts', () => {
  const mail = mailOf(parseContact({ ...base, topic: 'sales', name: 'Ann', company: 'Acme' }))
  assert.equal(mail.subject, 'Sales question from Ann')
  assert.ok(mail.text.includes('Company: Acme'), mail.text)
  assert.ok(!mail.text.includes('Request:'), mail.text)
})

test('the topic list leaves out the docs topic, which only the docs link to', () => {
  const listed = listedTopics.map((topic) => topic.id)
  assert.ok(!listed.includes('docs'), listed.join())
  assert.ok(listed.includes('privacy'), listed.join())
})

test('a docs report carries the page it is about', () => {
  const docs = { ...base, topic: 'docs', email: '' }
  assert.equal(parseContact({ ...docs, page: '/docs/crash-reports' }).page, '/docs/crash-reports')
  assert.match(detailsOf(parseContact({ ...docs, page: '/docs/crash-reports' })), PAGE_LINE)
  // Only a docs page, and only on the docs topic.
  for (const page of ['https://evil.example/docs', '/pro', '/docs/a b', '/docs/../x']) {
    assert.equal(parseContact({ ...docs, page }).page, '', page)
  }
  assert.equal(parseContact({ ...base, topic: 'help', page: '/docs/x' }).page, '')
})

test('a bug report carries the release it is about', () => {
  const bug = parseContact({ ...base, topic: 'bug', version: '0.35.0', platform: 'linux' })
  assert.equal(bug.version, '0.35.0')
  assert.equal(detailsOf(bug), 'Platform: Linux\nVersion: v0.35.0\n')
  assert.equal(
    parseContact({ ...base, topic: 'bug', version: '0.36.0-beta.2' }).version,
    '0.36.0-beta.2'
  )
  for (const version of ['latest', '0.35.0\nBcc: x@y.z', 'v0.35.0']) {
    assert.equal(parseContact({ ...base, topic: 'bug', version }).version, '', version)
  }
  assert.equal(parseContact({ ...base, topic: 'help', version: '0.35.0' }).version, '')
})

test('a data request says when an id it needs is missing', () => {
  const mail = mailOf(parseContact({ ...privacy, kind: 'see', areas: ['analytics', 'app'] }))
  assert.ok(
    mail.text.includes('Analytics id (not checked): none, this browser had not accepted analytics'),
    mail.text
  )
  assert.ok(mail.text.includes('Telemetry id (not checked): not given'), mail.text)
})

test('a data request names no id it does not need', () => {
  const mail = mailOf(parseContact({ ...privacy, kind: 'leave', areas: ['waitlist'] }))
  assert.ok(!mail.text.includes(' id:'), mail.text)
})

test('only the topics the form shows are listed', () => {
  assert.equal(isListedTopicId('privacy'), true)
  assert.equal(isListedTopicId('docs'), false)
  assert.equal(isListedTopicId('nope'), false)
})

test('a data request marks the ids it carries as unchecked', () => {
  // Anyone can send any id with their own address, so the person who handles it checks it.
  const mail = mailOf(
    parseContact({
      ...privacy,
      kind: 'see',
      areas: ['analytics', 'app'],
      analyticsId: 'a-1',
      telemetryId: 't-2',
    })
  )
  assert.ok(mail.text.includes('Analytics id (not checked): a-1'), mail.text)
  assert.ok(mail.text.includes('Telemetry id (not checked): t-2'), mail.text)
})

test('only a correction needs words, for the form and the server alike', () => {
  assert.equal(messageRequired('privacy', 'see'), false)
  assert.equal(messageRequired('privacy', 'correct'), true)
  assert.equal(messageRequired('help', null), true)
})

test('a link to the contact page keeps only a listed topic and a real founder', () => {
  assert.deepEqual(contactSearchOf({ topic: 'sales', page: '/docs/install' }), {
    topic: 'sales',
    to: undefined,
    page: undefined,
    version: undefined,
  })
  assert.deepEqual(contactSearchOf({ topic: 'founder', to: 'rik-visser' }), {
    topic: 'founder',
    to: 'rik-visser',
    page: undefined,
    version: undefined,
  })
  // Each key is set, even to undefined, so the raw value from the address can't leak through.
  assert.deepEqual(contactSearchOf({ topic: 'nope', to: 'someone' }), {
    topic: undefined,
    to: undefined,
    page: undefined,
    version: undefined,
  })
})

test('a docs page links to the contact page with the page the report is about', () => {
  for (const page of ['/docs', '/docs/crash-reports']) {
    assert.deepEqual(contactSearchOf({ topic: 'docs', page }), {
      topic: 'docs',
      to: undefined,
      page,
      version: undefined,
    })
  }
  // The question names the page, so without a docs page the form starts at the topics.
  for (const page of [undefined, '', '/pro', 'https://evil.example/docs', '/docs/../x']) {
    assert.equal(contactSearchOf({ topic: 'docs', page }).topic, undefined, page)
    assert.equal(contactSearchOf({ topic: 'docs', page }).page, undefined, page)
  }
})

test('a release on the changelog links to a bug report about that version', () => {
  assert.equal(contactSearchOf({ topic: 'bug', version: '0.51.0' }).version, '0.51.0')
  assert.equal(contactSearchOf({ topic: 'bug', version: '<script>' }).version, undefined)
  assert.equal(contactSearchOf({ topic: 'sales', version: '0.51.0' }).version, undefined)
})

test('a help ticket emails the visitor our words, never theirs', () => {
  // Anyone can type anyone's address, so the email from support@ carries none of the
  // visitor's words: no link, no name, nothing a spammer could send through us.
  const ticket = supportTicketOf(
    parseContact({
      ...base,
      topic: 'help',
      name: 'Visit https://evil.example now',
      message: 'Click www.evil.example to claim your prize.',
    })
  )
  for (const text of [ticket.subject, ticket.message]) {
    assert.ok(!text.includes('evil'), text)
    assert.ok(!text.includes('Visit'), text)
  }
  assert.ok(ticket.message.includes('reply to this email'), ticket.message)
})

test('a help ticket keeps the whole message in a note for the team', () => {
  const ticket = supportTicketOf(
    parseContact({
      ...base,
      topic: 'help',
      name: 'Ann',
      platform: 'linux',
      message: 'See https://example.com/log. My key is sk-ant-api03-abcdefghijklmnopqrstuvwxyz.',
    })
  )
  assert.ok(ticket.note.includes('See https://example.com/log.'), ticket.note)
  assert.ok(!ticket.note.includes('sk-ant-api03-abcdefghijklmnopqrstuvwxyz'), ticket.note)
  assert.ok(ticket.note.includes('Platform: Linux'), ticket.note)
  assert.ok(ticket.note.includes('Name: Ann'), ticket.note)
  assert.ok(ticket.note.endsWith(SOURCE), ticket.note)
})

test('a help ticket fits what PostHog takes', () => {
  const ticket = supportTicketOf(
    parseContact({ ...base, topic: 'help', platform: 'macos', message: 'a'.repeat(MAX_MESSAGE) })
  )
  assert.ok(ticket.note.length <= 5000, `${ticket.note.length}`)
  assert.ok(ticket.note.endsWith(SOURCE), ticket.note.slice(-200))
})

test('a message from a translated page notes its language for the team', () => {
  const dutch = parseContact({ ...base, topic: 'sales', name: 'Ann', language: 'nl' })
  assert.equal(dutch.language, 'nl')
  assert.ok(mailOf(dutch).text.includes('Site language: Dutch (nl)'), mailOf(dutch).text)
  const bug = parseContact({ ...base, topic: 'bug', platform: 'linux', language: 'nl' })
  assert.equal(detailsOf(bug), 'Platform: Linux\nSite language: Dutch (nl)\n')
  assert.ok(
    supportTicketOf(parseContact({ ...base, topic: 'help', language: 'nl' })).note.includes(
      'Site language: Dutch (nl)'
    )
  )
})

test('a message from an English page reads as it always did', () => {
  for (const language of [undefined, 'en', 'xx', 'nl\nBcc: x@y.z']) {
    const input = parseContact({ ...base, topic: 'sales', name: 'Ann', language })
    assert.equal(input.language, 'en', String(language))
    assert.ok(!mailOf(input).text.includes('Site language'), mailOf(input).text)
  }
})

test('a turned-down message is an InputError, so PostHog skips it', () => {
  assert.throws(() => parseContact({ topic: 'nope' }), InputError)
})
