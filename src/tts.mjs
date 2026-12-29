import { waveBuffer } from './speech.mjs'
import { speakers, expressiveSpeakers } from './speakers.mjs'

const sampleRate = 22050
const standardModel = 'bulbul:v4-flash'
const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' })

// The provider counts delivery cues against the same limit as the spoken text.
function parts(text, tone) {
  const cue = tone === 'urgent' ? '<fear>' : tone === 'relieved' ? '<happy>' : ''
  const limit = 500 - cue.length
  const clips = []
  while (text.length > limit) {
    let boundary = 0,
      word = 0,
      sentence = 0
    for (const { index, segment } of graphemes.segment(text)) {
      if (index + segment.length > limit) break
      boundary = index + segment.length
      if (/\s/u.test(segment)) word = boundary
      if (/[.!?।॥…]/u.test(segment) && /\s/u.test(text[boundary])) sentence = boundary
    }
    if (!boundary) throw Error('Speech segment too long.')
    const end = sentence || word || boundary
    clips.push(cue + text.slice(0, end).trim())
    text = text.slice(end).trimStart()
  }
  if (text) clips.push(cue + text)
  return clips
}

// All clips are signed linear 16-bit little-endian samples from the same voice.
// A single WAV header lets the browser play the whole turn without gaps.
function wave(clips) {
  const size = clips.reduce((sum, buf) => sum + buf.length, 0)
  const bytes = Buffer.from(waveBuffer(size / 2, sampleRate))
  let offset = 44
  for (const clip of clips) offset += clip.copy(bytes, offset)
  return bytes
}

export function createSpeech({ model, request, now = Date.now }) {
  let retryAfter = 0
  return async function speak({ text, language, person, tone, signal }) {
    // Only the server can insert performance tags. Transcripts stay plain text.
    const clean = text
      .replace(/<\/?[a-z][^<>]*>|\[\s*\/?(?:LAUGH|CRY|SIGH|COUGH)\s*\]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (!clean) throw Object.assign(Error('Enter text to speak.'), { public: true, status: 400 })
    signal.throwIfAborted()
    if (model && model !== standardModel && now() >= retryAfter) {
      const budget = AbortSignal.any([signal, AbortSignal.timeout(90000)])
      try {
        const clips = []
        for (const part of parts(clean, tone)) {
          budget.throwIfAborted()
          const result = await request(
            'text-to-speech',
            {
              text: part,
              language_code: language,
              model,
              speaker: expressiveSpeakers[language][person],
              speech_sample_rate: sampleRate,
              output_audio_codec: 'linear16',
            },
            90000,
            budget,
          )
          budget.throwIfAborted()
          const pcm = Buffer.from(result.audios?.[0] || '', 'base64')
          if (!pcm.length || pcm.length % 2 || pcm.toString('ascii', 0, 4) === 'RIFF')
            throw Error('Invalid speech samples.')
          clips.push(pcm)
        }
        return { bytes: wave(clips), expressive: true }
      } catch (err) {
        signal.throwIfAborted()
        if ([401, 402, 429].includes(err.upstreamStatus)) throw err
        // Skip repeated access errors after a grant expires. A bad voice or a
        // transient failure only affects this particular turn.
        if ([403, 404, 422].includes(err.upstreamStatus)) retryAfter = now() + 600000
      }
    }
    // Regenerate the entire turn so it never changes voices mid-sentence.
    const result = await request(
      'text-to-speech',
      {
        text: clean,
        language_code: language,
        model: standardModel,
        speaker: speakers[language][person],
      },
      24000,
      signal,
    )
    if (!result.audios?.[0])
      throw Object.assign(Error('No speech returned.'), { public: true, status: 502 })
    return { bytes: Buffer.from(result.audios[0], 'base64'), expressive: false }
  }
}
