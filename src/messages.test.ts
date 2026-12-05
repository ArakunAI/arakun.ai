import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { siteLanguages, sourceLanguage } from './site-language.ts'

// The message files: the code's text and what each language makes of it. See "Translating
// the site" in the README.

const read = (language: string): Record<string, string> =>
  JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))

const english = read(sourceLanguage)
const translations = siteLanguages
  .filter((language) => language !== sourceLanguage)
  .map((language) => ({ language, messages: read(language) }))

/** The placeholders and markup tags of a message, which a translation must keep. */
const CODE_FILE = /\.tsx?$/u
// As src/rich.tsx reads them: a pair of tags, not nested.
const PAIR = /<(?<name>\w+)>[^<]*<\/\k<name>>/gu
const TAG_LEFT = /<\/?\w+>/u
const tokens = (text: string) => (text.match(/\{\w+\}|<\/?\w+>/gu) ?? []).sort()

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      // Paraglide's output names every key.
      return entry.name === 'paraglide' ? [] : sourceFiles(path)
    }
    const code = CODE_FILE.test(entry.name) && !entry.name.endsWith('.test.ts')
    return code ? [path] : []
  })
}

test('a translation has no key the English file lacks', () => {
  for (const { language, messages } of translations) {
    const extra = Object.keys(messages).filter((key) => !Object.hasOwn(english, key))
    assert.deepEqual(extra, [], `messages/${language}.json`)
  }
})

test('a translation keeps every placeholder and tag', () => {
  for (const { language, messages } of translations) {
    for (const [key, text] of Object.entries(messages)) {
      const source = english[key]
      if (source !== undefined) {
        assert.deepEqual(tokens(text), tokens(source), `${key} in messages/${language}.json`)
      }
    }
  }
})

test('every message closes each tag before the next one opens', () => {
  for (const { language, messages } of [
    { language: sourceLanguage, messages: english },
    ...translations,
  ]) {
    for (const [key, text] of Object.entries(messages)) {
      assert.doesNotMatch(text.replace(PAIR, ''), TAG_LEFT, `${key} in messages/${language}.json`)
    }
  }
})

test('every English key is used in the code', () => {
  const code = sourceFiles(new URL('.', import.meta.url).pathname)
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n')
  const unused = Object.keys(english).filter((key) => !new RegExp(`\\b${key}\\b`, 'u').test(code))
  assert.deepEqual(unused, [])
})
