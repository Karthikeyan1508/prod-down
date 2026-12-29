import { htmlLanguage } from './languages.mjs'
import { LanguageOptions } from './TeamLanguage'
import { useState } from 'react'
import {
  ArrowUpRight,
  CheckCircle2,
  Files,
  Download,
  Languages,
  ScanLine,
  Volume2,
  Square,
  Upload,
  Bus,
  LoaderCircle,
  TriangleAlert,
  Paperclip,
} from 'lucide-react'
import { customers } from './engine.mjs'
import { useSim, languages, post, type Lang, type Scan } from './model'

import { Records } from './Operations'
const attrs = ['Passenger', 'Booking ID', 'Bus', 'Seat', 'Time', 'Status']
export function Evidence() {
  const { s, c, update, toast, mark, jump, speak, speaking, preparing, stop } = useSim()
  function playback(text: string, lang: Lang, label: string) {
    const active = speaking === text
    return (
      <button
        className="icon"
        title={active ? 'Stop voice' : label}
        onClick={() => (active ? stop() : speak(text, 'Priya', lang))}
      >
        {active ? preparing ? <LoaderCircle className="spin" /> : <Square /> : <Volume2 />}
      </button>
    )
  }
  const complaint = c.complaint
  const complaintLanguage = s.lang === 'kn-IN' ? 'en-IN' : s.lang
  const [busy, setBusy] = useState(''),
    [translated, setTranslated] = useState<{ lang: Lang; text: string }>(),
    [custom, setCustom] = useState<Scan>()
  const [show, setShow] = useState(-1)
  async function scan(i: number, file?: File) {
    setBusy('scan' + i)
    try {
      if (file && file.size > 6 * 1024 * 1024) throw Error('Use a file under 6 MB.')
      const form = new FormData()
      if (file) form.set('file', file)
      const data = await post('parse', file ? form : { i })
      if (file) setCustom(data)
      else update({ scans: s.scans.map((x, j) => (i === j ? data : x)) })
      mark('scan')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy('')
    }
  }
  async function translate(reply: boolean) {
    setBusy(reply ? 'reply' : 'translate')
    try {
      const data = await post('translate', {
        text: reply ? s.notes : complaint,
        source: reply ? 'en-IN' : 'kn-IN',
        lang: reply ? s.target : complaintLanguage,
      })
      if (reply) update({ translation: data.text, original: s.notes })
      else setTranslated({ lang: complaintLanguage, text: data.text })
      mark('translation')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy('')
    }
  }
  const records = customers.map(
    (c, i) => s.scans[i]?.fields || [c.name, c.id, 'KA-204', '12A', c.time, 'Confirmed'],
  )
  const conflict =
    [2, 3, 5].every((i) => records[0][i] !== '—' && records[0][i] === records[1][i]) &&
    records[0][5].toLowerCase() === 'confirmed' &&
    records[0][1] !== records[1][1] &&
    records.every((r) => r[1] !== '—')
  return (
    <div className="stack">
      {c.kind !== 'tickets' ? (
        <Records />
      ) : (
        <section className="card">
          <div className="bar">
            <h2>
              <Files />
              Booking receipts
            </h2>
            <span className="muted">2 attachments</span>
          </div>
          <div className="tickets">
            {customers.map((c, i) => (
              <div className="ticket" key={c.id}>
                <div className="row">
                  <span className="row">
                    <Bus /> RouteLine
                  </span>
                  <a
                    className="icon"
                    href={'/api/receipt/' + i}
                    target="_blank"
                    rel="noreferrer"
                    title="View PDF"
                  >
                    <Download />
                  </a>
                </div>
                <b>Bengaluru → Mysuru</b>
                <div className="row">
                  <strong>{c.name}</strong>
                  <strong>12A</strong>
                </div>
                <div className="row">
                  <button className="link" onClick={() => jump(i + 3, 'API requests', i)}>
                    {c.id}
                    <ArrowUpRight />
                  </button>
                  <code>{c.time}</code>
                </div>
                <button className="secondary" disabled={!!busy} onClick={() => scan(i)}>
                  {busy === 'scan' + i ? (
                    <LoaderCircle className="spin" />
                  ) : s.scans[i] ? (
                    <CheckCircle2 />
                  ) : (
                    <ScanLine />
                  )}
                  {busy === 'scan' + i
                    ? 'Reading PDF…'
                    : s.scans[i]
                      ? 'Scan again'
                      : 'Scan with Document AI'}
                </button>
              </div>
            ))}
          </div>
          {conflict && (
            <p className="warning">
              <TriangleAlert />
              Same bus and seat on two different confirmed tickets.
            </p>
          )}
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>Field</th>
                  {records.map((_, i) => (
                    <th key={i}>
                      {s.scans[i] ? (
                        <button className="link" onClick={() => setShow(show === i ? -1 : i)}>
                          OCR text {i + 1}
                        </button>
                      ) : (
                        'Receipt ' + (i + 1) + ' · sample'
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {attrs.map((a, j) => (
                  <tr key={a}>
                    <td>{a}</td>
                    {records.map((r, i) => (
                      <td key={i} className={conflict && [2, 3].includes(j) ? 'red' : ''}>
                        {j === 1 && r[j] === customers[i].id ? (
                          <button className="link" onClick={() => jump(i + 3, 'Database', i)}>
                            {r[j]}
                            <ArrowUpRight />
                          </button>
                        ) : (
                          r[j]
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {show >= 0 && <pre>{s.scans[show]?.raw}</pre>}
          <details className="inside">
            <summary>
              <Paperclip />
              Inspect another receipt
            </summary>
            <p>
              Use a synthetic PDF, JPEG or PNG up to 6 MB. Selecting a file sends it to Sarvam Document
              AI for extraction.
            </p>
            <label className="secondary">
              <Upload />
              {busy === 'scan2' ? 'Reading…' : 'Choose file'}
              <input
                type="file"
                hidden
                accept="application/pdf,image/jpeg,image/png"
                disabled={!!busy}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void scan(2, f)
                  e.target.value = ''
                }}
              />
            </label>
            {custom && (
              <>
                <p>{attrs.map((a, i) => a + ' · ' + custom.fields[i]).join('   /   ')}</p>
                <pre>{custom.raw}</pre>
              </>
            )}
          </details>
        </section>
      )}
      <section className="card">
        <div className="bar">
          <h2>
            <Languages />
            Customer complaint
          </h2>
          <small>Kannada</small>
        </div>
        <div className="padded form">
          <strong lang="kn">{complaint}</strong>
          {translated?.lang === complaintLanguage && (
            <p lang={htmlLanguage(complaintLanguage)}>{translated.text}</p>
          )}
          <div className="row">
            <button className="secondary" disabled={!!busy} onClick={() => translate(false)}>
              {busy === 'translate' ? 'Translating…' : 'Translate to ' + languages[complaintLanguage]}
            </button>
            {playback(complaint, 'kn-IN', 'Play complaint')}
          </div>
          <label>
            Draft a customer update in English
            <textarea
              rows={3}
              maxLength={800}
              value={s.notes}
              onChange={(e) => update({ notes: e.target.value, translation: '' })}
              placeholder="Acknowledge the problem and explain what happens next."
            />
          </label>
          <div className="row">
            <select
              aria-label="Customer language"
              disabled={busy === 'reply'}
              value={s.target}
              onChange={(e) => update({ target: e.target.value as Lang, translation: '' })}
            >
              <LanguageOptions customer />
            </select>
            <button
              className="secondary"
              disabled={!s.notes.trim() || !!busy}
              onClick={() => translate(true)}
            >
              {busy === 'reply' ? 'Translating…' : 'Translate draft'}
            </button>
          </div>
          {s.translation && s.original === s.notes && (
            <p lang={htmlLanguage(s.target)}>
              {s.translation} {playback(s.translation, s.target, 'Play translation')}
            </p>
          )}
          <small>Practice only. Translation uses Sarvam. No customer receives this message.</small>
        </div>
      </section>
    </div>
  )
}
