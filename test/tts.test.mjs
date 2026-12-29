import assert from 'node:assert/strict'
import test from 'node:test'
import { createSpeech } from '../src/tts.mjs'
import { speakers, expressiveSpeakers } from '../src/speakers.mjs'
import { locales } from '../src/languages.mjs'

const turn = {
  text: 'Is the service healthy?',
  language: 'ta-IN',
  person: 'Meera',
  signal: new AbortController().signal,
}
const model = 'test-only-voice'
const clip = (n) => ({ audios: [Buffer.from([n, 0]).toString('base64')] })
const denied = (upstreamStatus) => Object.assign(new Error('Provider error'), { upstreamStatus })

test('An unconfigured installation keeps the standard voice and never sends cues', async () => {
  const calls = []
  const speak = createSpeech({
    request: async (path, body) => {
      calls.push({ path, body })
      return clip(1)
    },
  })
  const out = await speak({ ...turn, tone: 'urgent' })
  assert.equal(out.expressive, false)
  assert.deepEqual(calls, [
    {
      path: 'text-to-speech',
      body: {
        text: turn.text,
        language_code: turn.language,
        model: 'bulbul:v4-flash',
        speaker: speakers[turn.language].Meera,
      },
    },
  ])
})

test('All supported languages have four distinct expressive voices with the requested language code', async () => {
  for (const language of Object.keys(locales)) {
    const used = new Set()
    for (const person of ['Meera', 'Priya', 'Arjun', 'Ananya']) {
      let sent
      const speak = createSpeech({
        model,
        request: async (path, body) => {
          sent = body
          return clip(1)
        },
      })
      assert.equal((await speak({ ...turn, language, person })).expressive, true)
      assert.equal(sent.model, model)
      assert.equal(sent.language_code, language)
      assert.equal(sent.speaker, expressiveSpeakers[language][person])
      assert.equal(sent.text, turn.text)
      assert.ok(sent.speaker)
      used.add(sent.speaker)
    }
    assert.equal(used.size, 4)
  }
})

test('Long replies split on sentences, repeat the cue and yield one ordered mono WAV', async () => {
  const sentence = 'दो यात्रियों की सीट एक है।'
  const text = Array(39).fill(sentence).join(' ')
  const calls = []
  const speak = createSpeech({
    model,
    request: async (path, body) => {
      calls.push(body)
      return clip(calls.length)
    },
  })
  const { bytes, expressive } = await speak({ ...turn, language: 'hi-IN', text, tone: 'urgent' })
  assert.equal(expressive, true)
  assert.ok(calls.length > 1)
  for (const body of calls) {
    assert.match(body.text, /^<fear>.*।$/u)
    assert.ok(body.text.length <= 500)
    assert.equal(body.speaker, calls[0].speaker)
    assert.equal(body.speech_sample_rate, 22050)
    assert.equal(body.output_audio_codec, 'linear16')
  }
  assert.equal(calls.map((call) => call.text.replace('<fear>', '')).join(' '), text)
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
  assert.equal(bytes.readUInt32LE(4), bytes.length - 8)
  assert.equal(bytes.toString('ascii', 8, 12), 'WAVE')
  assert.equal(bytes.readUInt16LE(22), 1)
  assert.equal(bytes.readUInt32LE(24), 22050)
  assert.equal(bytes.readUInt16LE(34), 16)
  assert.equal(bytes.readUInt32LE(40), calls.length * 2)
  for (let i = 0; i < calls.length; i++) assert.equal(bytes.readInt16LE(44 + 2 * i), i + 1)
})

test('A hard split preserves combining marks and emoji even with no spaces', async () => {
  const text = 'क्षि🚀'.repeat(160)
  const parts = []
  const speak = createSpeech({
    model,
    request: async (_, body) => {
      parts.push(body.text)
      return clip(1)
    },
  })
  await speak({ ...turn, text, tone: 'relieved' })
  assert.equal(parts.map((p) => p.slice(7)).join(''), text)
  assert.ok(parts.every((p) => p.length <= 500 && /^<happy>(?:क्षि|🚀)+$/u.test(p)))
})

test('User markup cannot insert performance cues or erase spoken comparisons', async () => {
  const calls = []
  const speak = createSpeech({
    model,
    request: async (_, body) => {
      calls.push(body.text)
      return clip(1)
    },
  })
  await speak({ ...turn, text: '<shout>Load < 4 and capacity > 20.</shout> [LAUGH]', tone: 'arbitrary' })
  await assert.rejects(speak({ ...turn, text: '<happy>[cough]' }), { status: 400 })
  assert.deepEqual(calls, ['Load < 4 and capacity > 20.'])
})

test('Access denied temporarily selects the standard voice and retries later', async () => {
  const calls = []
  let time = 1
  const speak = createSpeech({
    model,
    now: () => time,
    request: async (_, body) => {
      calls.push(body)
      if (calls.length === 1) throw denied(422)
      return clip(1)
    },
  })
  assert.equal((await speak({ ...turn, tone: 'urgent' })).expressive, false)
  assert.equal(calls[1].speaker, speakers[turn.language].Meera)
  assert.equal(calls[1].text, turn.text)
  assert.equal((await speak(turn)).expressive, false)
  time += 600001
  assert.equal((await speak(turn)).expressive, true)
  assert.deepEqual(
    calls.map((c) => c.model === model),
    [true, false, false, true],
  )
})

test('A partial synthesis is discarded and the whole reply uses one standard voice', async () => {
  const calls = []
  const text = 'The server is recovering. '.repeat(22).trim()
  const speak = createSpeech({
    model,
    request: async (_, body) => {
      calls.push(body)
      return calls.length === 2 ? { audios: [] } : clip(calls.length)
    },
  })
  const result = await speak({ ...turn, text, tone: 'relieved' })
  assert.equal(result.expressive, false)
  assert.deepEqual(result.bytes, Buffer.from([3, 0]))
  assert.equal(calls[2].text, text)
  assert.equal(calls[2].speaker, speakers[turn.language].Meera)
  assert.equal((await speak(turn)).expressive, true)
})

test('An interruption cancels synthesis without starting another part or fallback', async () => {
  const abort = new AbortController()
  let calls = 0
  const speak = createSpeech({
    model,
    request: async (_, body, ms, signal) => {
      calls++
      abort.abort()
      signal.throwIfAborted()
    },
  })
  await assert.rejects(speak({ ...turn, text: turn.text.repeat(33), signal: abort.signal }), {
    name: 'AbortError',
  })
  assert.equal(calls, 1)
})

test('Key, credit and rate limits never trigger a second billed request', async () => {
  for (const status of [401, 402, 429]) {
    let count = 0
    const speak = createSpeech({
      model,
      request: async () => {
        count++
        throw denied(status)
      },
    })
    await assert.rejects(speak(turn), { upstreamStatus: status })
    assert.equal(count, 1)
  }
})
