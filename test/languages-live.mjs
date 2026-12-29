import assert from 'node:assert/strict'
import { locales } from '../src/languages.mjs'
import { speakers } from '../src/speakers.mjs'
import { setTimeout as wait } from 'node:timers/promises'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173'
const args = process.argv.slice(2)
const codes = args.length ? args : Object.keys(locales)
async function post(api, body) {
  const form = body instanceof FormData
  const res = await fetch(base + '/api/' + api, {
    method: 'POST',
    headers: { 'X-ProdDown': '1', ...(!form && { 'Content-Type': 'application/json' }) },
    body: form ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(api === 'speak' ? 120000 : 36000),
  })
  if (!res.ok) throw Error(api + ' ' + res.status + ' ' + (await res.text()).slice(0, 125))
  if (api === 'speak' && process.env.CHECK_EXPRESSIVE === '1')
    assert.equal(
      res.headers.get('X-ProdDown-Voice'),
      'expressive',
      'Expected expressive speech for ' + body.person,
    )
  return api === 'speak' ? res.blob() : res.json()
}
for (const lang of codes) {
  const { name, script } = locales[lang]
  try {
    const text = 'We have received two complaints about the same seat.'
    const sentence =
      lang === 'en-IN' ? text : (await post('translate', { text, source: 'en-IN', lang })).text
    assert.match(sentence, script)
    const actors = process.env.CHECK_ALL_VOICES === '1' ? Object.keys(speakers[lang]) : ['Meera']
    let audio
    for (const person of actors) {
      const clip = await post('speak', { text: sentence, lang, person })
      assert(clip.size > 1000, person + ' did not speak')
      audio ??= clip
    }
    const turn = new FormData()
    turn.set('file', audio, 'turn.wav')
    turn.set('lang', lang)
    const transcript = await post('listen', turn)
    assert.match(transcript.text, script)
    const result = await post('chat', {
      incident: '042',
      person: 'Priya',
      lang,
      context: 'A passenger has reported a double booking for seat 12A.',
      message: transcript.text,
    })
    assert.match(result.text, script)
    console.log(name, 'OK', actors.length, 'voice(s), transcript, reply:', result.text.slice(0, 85))
  } catch (e) {
    console.error(name, e.message.slice(0, 240))
    process.exitCode = 1
  }
  if (lang === codes.at(-1)) break
  // Leave headroom for the shared demo server's request limit.
  await wait(process.env.CHECK_ALL_VOICES === '1' ? 7400 : 3600)
}
