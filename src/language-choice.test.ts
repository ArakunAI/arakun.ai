import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chosenLanguage, countryLanguage, languageRedirect } from './language-choice.ts'

const visit = {
  method: 'GET',
  path: '/features',
  search: '',
  accept: 'text/html,application/xhtml+xml',
  userAgent: 'Mozilla/5.0',
  cookie: null,
  country: null,
  acceptLanguage: null,
}

test('the language cookie is read among other cookies', () => {
  assert.equal(chosenLanguage('ph_x=1; lang=nl; other=2'), 'nl')
  assert.equal(chosenLanguage('lang=en'), 'en')
  assert.equal(chosenLanguage('lang=de'), null)
  assert.equal(chosenLanguage('xlang=nl'), null)
  assert.equal(chosenLanguage(null), null)
})

test('a country maps to its language', () => {
  assert.equal(countryLanguage('NL', null), 'nl')
  assert.equal(countryLanguage('SR', null), 'nl')
  assert.equal(countryLanguage('ES', null), 'es')
  assert.equal(countryLanguage('MX', null), 'es')
  assert.equal(countryLanguage('US', null), null)
  assert.equal(countryLanguage('DE', null), null)
  assert.equal(countryLanguage(null, null), null)
})

test('Belgium gets Dutch only when the browser asks for it', () => {
  assert.equal(countryLanguage('BE', 'nl-BE,nl;q=0.9,en;q=0.8'), 'nl')
  assert.equal(countryLanguage('BE', 'fr-BE,fr;q=0.9'), null)
  assert.equal(countryLanguage('BE', null), null)
})

test('a first visit from the Netherlands opens the Dutch page', () => {
  assert.equal(languageRedirect({ ...visit, country: 'NL' }), '/nl/features')
  assert.equal(languageRedirect({ ...visit, path: '/', country: 'NL' }), '/nl')
  assert.equal(
    languageRedirect({ ...visit, path: '/download', search: '?os=mac', country: 'ES' }),
    '/es/download?os=mac'
  )
})

test('a visitor from elsewhere stays on English', () => {
  assert.equal(languageRedirect({ ...visit, country: 'US' }), null)
  assert.equal(languageRedirect({ ...visit, country: 'DE' }), null)
  assert.equal(languageRedirect(visit), null)
})

test('the chosen language beats the country', () => {
  assert.equal(languageRedirect({ ...visit, country: 'NL', cookie: 'lang=en' }), null)
  assert.equal(languageRedirect({ ...visit, country: 'US', cookie: 'lang=es' }), '/es/features')
})

test('a link to a translated page opens the page it names', () => {
  assert.equal(languageRedirect({ ...visit, path: '/nl/features', cookie: 'lang=en' }), null)
  assert.equal(languageRedirect({ ...visit, path: '/es/features', country: 'NL' }), null)
})

test('English-only pages stay where they are', () => {
  for (const path of ['/blog', '/docs/install', '/changelog', '/install.sh']) {
    assert.equal(languageRedirect({ ...visit, path, country: 'NL' }), null, path)
  }
})

test('only a browser opening a page is sent on', () => {
  assert.equal(languageRedirect({ ...visit, country: 'NL', method: 'POST' }), null)
  assert.equal(languageRedirect({ ...visit, country: 'NL', accept: 'text/markdown' }), null)
  assert.equal(languageRedirect({ ...visit, country: 'NL', accept: null }), null)
  assert.equal(
    languageRedirect({
      ...visit,
      country: 'NL',
      userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    }),
    null
  )
})
