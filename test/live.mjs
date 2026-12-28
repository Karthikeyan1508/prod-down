import assert from 'node:assert/strict'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173'
const post = async (name, data) => {
  const form = data instanceof FormData
  const r = await fetch(base + '/api/' + name, {
    method: 'POST',
    headers: { 'X-ProdDown': '1', ...(form ? {} : { 'Content-Type': 'application/json' }) },
    body: form ? data : JSON.stringify(data),
  })
  if (!r.ok) throw Error(name + ' ' + r.status + ' ' + (await r.text()).slice(0, 180))
  return name === 'speak' ? r.blob() : r.json()
}
const tasks = [
  async () => {
    const r = await post('chat', {
      context: 'Role: DB engineer. Original incident.',
      message: 'What is affected?',
      person: 'Meera',
      lang: 'en-IN',
    })
    console.log('chat', r.text)
  },
  async () => {
    console.log(
      'translation',
      await post('translate', {
        source: 'kn-IN',
        lang: 'en-IN',
        text: 'ನನ್ನ ಸೀಟ್ ಅನ್ನು ಇನ್ನೊಬ್ಬರಿಗೂ ಬುಕ್ ಮಾಡಿದ್ದಾರೆ.',
      }),
    )
  },
  async () => {
    const r = await post('assess', {
      answer:
        'Two requests read 12A as free before either write. An atomic insert with a unique seat per trip rejects the second write. Test all six interleavings.',
    })
    assert.equal(r.scores.length, 5)
    console.log('prism', r.scores)
  },
  async () => {
    const r = await post('parse', { i: 0 })
    console.log('document', r.fields, r.raw.slice(0, 180))
    assert.ok(r.fields.includes('BK10293'))
  },
  async () => {
    const clip = await post('speak', {
      text: 'Two bookings were confirmed for the same seat.',
      person: 'Arjun',
      lang: 'en-IN',
    })
    console.log('speech', clip.size, clip.type)
    const f = new FormData()
    f.set('file', clip, 'test.wav')
    console.log('transcript', await post('listen', f))
  },
  async () => {
    const clip = await post('speak', { text: 'ನಮಸ್ಕಾರ, ಟಿಕೆಟ್ ಪರಿಶೀಲಿಸಿ.', person: 'Meera', lang: 'kn-IN' })
    console.log('Kannada speech', clip.size, clip.type)
  },
]
for (const r of await Promise.allSettled(tasks.map((f) => f())))
  if (r.status === 'rejected') {
    console.error(r.reason)
    process.exitCode = 1
  }
