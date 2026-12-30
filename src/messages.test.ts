import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { agents, site } from './site.ts'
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
// Astro pages and components call messages too.
const CODE_FILE = /\.(?:tsx?|astro)$/u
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

// The home page says how many agents come after Claude Code and Codex in words, which a
// message parameter can't spell in three languages. This keeps the words and `agents` in step.
const MORE_AGENTS_WORD: Record<string, Record<number, string>> = {
  en: { 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight' },
  nl: { 3: 'drie', 4: 'vier', 5: 'vijf', 6: 'zes', 7: 'zeven', 8: 'acht' },
  es: { 3: 'tres', 4: 'cuatro', 5: 'cinco', 6: 'seis', 7: 'siete', 8: 'ocho' },
}

test('home_sub counts the agents after Claude Code and Codex', () => {
  const more = agents.length - 2
  for (const language of siteLanguages) {
    const word = MORE_AGENTS_WORD[language]?.[more]
    assert.ok(word, `add ${more} to MORE_AGENTS_WORD for ${language}`)
    const text = language === sourceLanguage ? english.home_sub : read(language).home_sub
    assert.match(text, new RegExp(`\\b${word}\\b`, 'iu'), `home_sub in messages/${language}.json`)
  }
})

test('site.line and site.description match the English messages', () => {
  assert.equal(site.line, english.site_line)
  assert.equal(site.description, english.site_description)
})
