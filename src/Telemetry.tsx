import { useEffect, useId, useRef, useState } from 'react'
import {
  Activity,
  ChartSpline,
  TrendingUp,
  ArrowUpRight,
  ArrowRight,
  Radio,
  History,
  X,
  MessagesSquare,
} from 'lucide-react'
import { time, useSim } from './model'
import { Avatar } from './Art'

import { readings } from './live.mjs'
// Detection history is retained alongside the rolling simulation.
type Signal = [string, string, number[], string]
const signals: Record<string, Signal[]> = {
  notifications: [
    [
      'Extra emails',
      '',
      [0, 0, 0, 0, 0, 1, 0, 1, 2, 0, 2, 3, 4, 2, 4, 6],
      'Check the rejected request as well as the ticket holder.',
    ],
    [
      'Mail p95',
      'ms',
      [150, 120, 90, 142, 165, 166, 200, 310, 288, 240, 360, 400, 420, 360, 420, 490],
      'Compare the email attempts for the two booking outcomes.',
    ],
    [
      'Requests / min',
      '',
      [212, 318, 245, 286, 222, 349, 461, 362, 578, 410, 632, 552, 725, 849, 780, 924],
      'Check the notification rule in every schedule.',
    ],
  ],
  cache: [
    [
      'Stale responses',
      '%',
      [0, 0, 1, 0, 1, 2, 1, 5, 13, 10, 20, 16, 27, 26, 35, 32],
      'The stale responses start with the promotion. Compare the version served on a hit to the committed price.',
    ],
    [
      'Price gap',
      '₹',
      [0, 0, 0, 0, 0, 0, 0, 20, 70, 50, 80, 135, 120, 155, 190, 200],
      'That ₹200 gap matches the discount on SKU-8. Can you find where the old price survives?',
    ],
    [
      'Cache hit rate',
      '%',
      [92, 91, 94, 92, 95, 96, 94, 93, 96, 94, 96, 98, 97, 99, 98, 98.4],
      'A high hit rate doesn’t tell us whether a price is current. We also need to protect the entries that didn’t change.',
    ],
  ],
  payments: [
    [
      'Duplicate charges',
      '%',
      [0, 0, 0, 0.2, 0, 0, 0.4, 1.6, 1, 2.8, 2.4, 4.1, 3.2, 4.6, 4.2, 4.8],
      'Look at attempts on the same order. A repeat purchase from the same buyer should still work.',
    ],
    [
      'Gateway p95',
      'ms',
      [120, 145, 130, 160, 210, 180, 265, 530, 430, 710, 615, 580, 914, 754, 970, 940],
      'A timeout only tells us the client stopped waiting. Check what the ledger did before the retry.',
    ],
    [
      'Retries / min',
      '',
      [2, 1, 4, 2, 3, 7, 5, 10, 22, 15, 23, 21, 28, 25, 35, 32],
      'The retry rate jumps with latency. Can you match req-1 and req-2 even when they land on different workers?',
    ],
  ],
  tickets: [
    [
      'Seat conflicts',
      '',
      [0, 0, 0, 0, 0, 1, 0, 0, 2, 1, 4, 2, 3, 6, 4, 7],
      'That’s the fleet-wide alert. Compare our two reads of 12A and the first successful write.',
    ],
    [
      'Booking p95',
      'ms',
      [112, 130, 140, 97, 132, 168, 139, 204, 254, 189, 310, 286, 398, 347, 470, 428],
      'A long gap between reading a seat and writing it leaves room for another buyer. Check the two timestamps.',
    ],
    [
      'Requests / min',
      '',
      [212, 318, 245, 286, 222, 349, 461, 362, 578, 410, 632, 552, 725, 849, 780, 924],
      'More requests make overlap likely. We need to protect seat 12A even if both buyers arrive together.',
    ],
  ],
  query: [
    [
      'Timeout rate',
      '%',
      [0, 1, 0, 1, 2, 0, 1, 6, 11, 9, 12, 20, 16, 24, 21, 27],
      'The largest merchants dominate the slow requests. Compare their plans with a new merchant.',
    ],
    [
      'Query p95',
      'ms',
      [24, 30, 31, 34, 40, 50, 117, 620, 410, 850, 1360, 1010, 1580, 1390, 1810, 1722],
      'The budget is 50 ms. Look at the work before LIMIT can return the first 20 rows.',
    ],
    [
      'Rows examined',
      'M',
      [0.1, 0.08, 0.1, 0.15, 0.1, 0.3, 0.73, 0.52, 0.81, 0.92, 1.2, 1.4, 1.1, 1.8, 1.7, 2],
      'Two million rows for a single shop is a red flag. Can the index serve the requested order too?',
    ],
  ],
  pool: [
    [
      'Waiting requests',
      '',
      [0, 1, 0, 1, 1, 0, 2, 5, 4, 8, 12, 10, 15, 21, 18, 24],
      'The queue grew while the database had room. Track how many slots come back from the failed batch.',
    ],
    [
      'Pool utilization',
      '%',
      [33, 25, 46, 36, 45, 67, 45, 52, 63, 47, 75, 89, 94, 99, 100, 100],
      'All three slots are checked out. The quota allows four, but can a bigger pool alone stop a leak?',
    ],
    [
      'Database CPU',
      '%',
      [10, 12, 9, 14, 12, 10, 11, 15, 13, 10, 14, 13, 11, 10, 13, 12],
      'Low CPU makes a saturated database less likely. Check for idle connections still held by the handler.',
    ],
  ],
  stream: [
    [
      'Duplicate labels',
      '',
      [0, 0, 0, 1, 0, 1, 1, 2, 1, 3, 7, 4, 6, 10, 9, 12],
      'Look for two deliveries with the same shipment identity. Label jobs must survive a worker restart.',
    ],
    [
      'Consumer lag',
      '',
      [12, 8, 17, 14, 23, 15, 42, 150, 85, 235, 195, 325, 252, 394, 366, 412],
      'Lag climbed around the restart. Which committed offsets can Kafka replay?',
    ],
    [
      'Redeliveries',
      '%',
      [0, 0.5, 0, 1, 1.2, 2, 1, 2.5, 2, 4, 2.5, 3.6, 5, 4.4, 6.7, 5.9],
      'The broker may redeliver a parcel with a fresh delivery ID. Compare the two dispatch records.',
    ],
  ],
  memory: [
    [
      'Cache usage',
      'MB',
      [18, 23, 28, 25, 35, 48, 57, 69, 5, 35, 45, 74, 7, 28, 63, 83],
      'That is over the 64 MB limit. Which earlier thumbnails could we drop before admitting the next one?',
    ],
    [
      'Worker restarts',
      '',
      [0, 0, 0, 1, 0, 0, 1, 2, 0, 1, 1, 3, 0, 1, 2, 4],
      'Each sharp memory drop lines up with a restart. Watch how much each decoded file retains.',
    ],
    [
      'Uploads / min',
      '',
      [12, 18, 11, 20, 14, 18, 22, 30, 27, 37, 24, 38, 29, 43, 33, 46],
      'Counting files hides how different the image sizes are. Compare a repeated thumbnail with a large original.',
    ],
  ],
  pipeline: [
    [
      'Revenue gap',
      '₹',
      [0, 0, 0, 0, 30, 15, 50, 120, 80, 165, 240, 190, 280, 370, 340, 400],
      'A ₹400 difference can hide both extra and missing entries. Reconcile T1, T2 and the refund separately.',
    ],
    [
      'Ingest delay',
      'min',
      [2, 9, 4, 12, 8, 4, 25, 62, 41, 63, 110, 95, 155, 128, 180, 194],
      'Some sales crossed midnight in transit. Check which timestamp picks the business date.',
    ],
    [
      'Replayed events',
      '%',
      [0, 0, 1, 0, 0, 1, 0, 2, 1.4, 3, 1.7, 4, 3, 4.3, 4, 5.2],
      'Retries should collapse to one payment. A refund on that order is a separate transaction.',
    ],
  ],
  retry: [
    [
      'Gateway errors',
      '%',
      [1, 0, 2, 1, 2, 4, 11, 46, 33, 60, 42, 57, 83, 71, 92, 86],
      'The 503s continue after the gateway recovers. Watch for clients hitting the same retry slot.',
    ],
    [
      'Upstream p95',
      'ms',
      [80, 104, 92, 144, 131, 155, 240, 505, 302, 722, 590, 825, 679, 958, 822, 970],
      'The upstream has a two-second deadline. How many spaced attempts can fit without competing for the same slot?',
    ],
    [
      'Retry traffic',
      '×',
      [1, 1, 1, 1, 1, 1.2, 1.1, 2.1, 1.8, 2.9, 2.2, 3.3, 3.1, 4.4, 4, 5],
      'The retry policy multiplies load. Check how it handles both transient responses and a permanent rejection.',
    ],
  ],
}
const format = (n: number, unit: string) =>
  unit === '₹'
    ? '₹' + n
    : String(n) + (unit === 'ms' || unit === 'MB' || unit === 'min' ? ' ' : '') + unit
function Trend({
  series,
  large = false,
  index = 15,
}: {
  series: number[]
  large?: boolean
  index?: number
}) {
  const id = useId(),
    max = Math.max(...series),
    min = Math.min(...series)
  const range = max - min || 1
  const coords = series.map((v, i) => [4 + i * 8, 36 - ((v - min) / range) * 28])
  const d = coords.map(([x, y], i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ')
  const [cx, cy] = coords[index]
  return (
    <svg
      aria-hidden
      className={'spark ' + (large ? 'large' : '')}
      viewBox="0 0 128 42"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity=".32" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
        </linearGradient>
      </defs>
      <path fill={'url(#' + id + ')'} d={d + 'V42H4Z'} />
      <path
        stroke="currentColor"
        strokeWidth={large ? 2.5 : 1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        fill="none"
        d={d}
      />
      {large && (
        <path
          d={'M' + cx + ' 1V42'}
          stroke="currentColor"
          opacity=".5"
          strokeDasharray="1,1"
          strokeWidth=".45"
        />
      )}
      <circle cx={cx} cy={cy} r={large ? 2 : 4} fill="currentColor" opacity=".15" />
      <circle cx={cx} cy={cy} r={large ? 1 : 2.5} fill="currentColor" />
    </svg>
  )
}
export function Telemetry() {
  const { c, reactTo, s } = useSim()
  const [selected, select] = useState(0),
    [minute, setMinute] = useState(15)
  const dialog = useRef<HTMLDialogElement>(null)
  const [history, archive] = useState(false)
  const original = signals[s.stage === 2 ? 'notifications' : c.kind]
  const live: Signal[] = original.map(([name, unit, points, note], i) => [
    name,
    unit,
    readings(c, s, points, i, unit),
    note,
  ])
  const data = history ? original : live,
    [title, unit, series, note] = data[selected]
  function stamp(i: number) {
    if (history) return i === 15 ? 'At detection' : 15 - i + ' min before detection'
    const sample = s.live.history.at(i - 16)
    if (!sample)
      return 15 - i - s.live.history.length === 0
        ? 'At detection'
        : 15 - i - s.live.history.length + ' min before detection'
    return 'T+' + time(sample.age)
  }
  const val = format(series[15], unit)
  const icons = [Activity, TrendingUp, ChartSpline]
  return (
    <section className="telemetry" aria-label="Live incident metrics">
      {live.map(([label, suffix, samples], i) => {
        const Icon = icons[i]
        return (
          <button
            className={'signal chart' + i}
            key={i}
            title={'Inspect ' + label.toLowerCase() + ' now'}
            onClick={() => {
              select(i)
              archive(false)
              setMinute(15)
              dialog.current?.showModal()
            }}
          >
            <span>
              <small>
                <Icon />
                {label}
              </small>
              <strong>{format(samples[15], suffix)}</strong>
            </span>
            <Trend series={samples} />
          </button>
        )
      })}
      <dialog
        className={'chartDialog chart' + selected}
        ref={dialog}
        aria-label="Incident metric"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close()
        }}
      >
        <div className="modal form">
          <div className="row">
            <h2>
              <Activity />
              {title}
            </h2>
            <button className="icon" title="Close" onClick={() => dialog.current?.close()}>
              <X />
            </button>
          </div>
          <small>INC-{c.id} · Simulated monitoring</small>
          <div className="metricMode">
            <button aria-pressed={!history} onClick={() => archive(false)}>
              Live readings
            </button>
            <button aria-pressed={history} onClick={() => archive(true)}>
              Detection history
            </button>
          </div>
          <div className="reading">
            <strong>{format(series[minute], unit)}</strong>
            <small>{stamp(minute)}</small>
          </div>
          <div
            className="bigTrend"
            role="group"
            aria-label="Select a reading"
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              setMinute(
                Math.min(
                  15,
                  Math.max(0, Math.round((((e.clientX - rect.left) / rect.width) * 128 - 4) / 8)),
                ),
              )
            }}
            onPointerLeave={() => setMinute(15)}
          >
            <Trend series={series} index={minute} large />
            {series.map((v, i) => (
              <button
                key={i}
                aria-label={format(v, unit) + ' · ' + stamp(i)}
                onFocus={() => setMinute(i)}
                onClick={() => setMinute(i)}
              />
            ))}
          </div>
          <div className="row">
            <small>{stamp(0)}</small>
            <small>{stamp(15)}</small>
          </div>
          <p>{c.impact}</p>
          <button
            className="primary"
            disabled={s.shared === title + ' · ' + val}
            onClick={() => {
              reactTo({
                type: 'signal',
                title,
                value: val,
                note:
                  !history && s.live.history.length
                    ? title +
                      ' is now ' +
                      val +
                      '. ' +
                      (s.live.closed
                        ? 'The checks are green. Let’s review the recovery.'
                        : s.live.held
                          ? 'The temporary restriction is on. How does this compare with detection?'
                          : 'Compare this with the original alert and the evidence.')
                    : note,
              })
              dialog.current?.close()
            }}
          >
            <Radio />
            {s.shared === title + ' · ' + val
              ? 'Shared with team'
              : 'Share ' + val + ' in war room'}{' '}
            <ArrowRight />
          </button>
        </div>
      </dialog>
    </section>
  )
}
export function Trail() {
  const { s, c, modal } = useSim()
  return (
    <>
      <p>
        INC-{c.id} · {s.role}
      </p>
      <div className="audit">
        {s.activity
          .slice()
          .reverse()
          .map(({ event, at }, i) => (
            <div key={i}>
              <History />
              <time>{time(at)}</time>
              <span>{event}</span>
            </div>
          ))}
      </div>
      <button className="secondary" onClick={() => modal('')}>
        Close timeline
      </button>
    </>
  )
}
export function TeamPeek({ open }: { open: () => void }) {
  const { s, drawer, paused } = useSim()
  const last = s.messages.at(-1)
  const [float, show] = useState(false)
  const [phone, setPhone] = useState(() => matchMedia('(max-width:1000px)').matches)
  useEffect(() => {
    const media = matchMedia('(max-width:1000px)')
    const change = () => setPhone(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    if (last?.by === 'You' || drawer) return
    show(true)
    const t = setTimeout(() => show(false), 6000)
    return () => {
      clearTimeout(t)
      show(false)
    }
  }, [last?.id, drawer])
  if (!phone || !last || drawer) return null
  const next = s.pending[0]
  const typing = next && !paused && last.by === 'You'
  return (
    <button className={'teamPeek ' + (float ? 'pop' : '')} onClick={open}>
      <Avatar who={typing ? next.by : last.by} />
      <span>
        <strong>
          {typing ? next.by : last.by} <small>· War room</small>
        </strong>
        <span>{typing ? 'Typing…' : last.text}</span>
      </span>
      {float ? <MessagesSquare /> : <ArrowUpRight />}
    </button>
  )
}
