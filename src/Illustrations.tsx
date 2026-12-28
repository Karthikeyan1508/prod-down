import { useId } from 'react'
import {
  CreditCard,
  Tags,
  Ticket,
  Database,
  Network,
  Boxes,
  Image,
  ChartNoAxesCombined,
  CloudLightning,
} from 'lucide-react'
import type { Incident } from './model'

export const symbols: Record<string, typeof CreditCard> = {
  payments: CreditCard,
  cache: Tags,
  tickets: Ticket,
  query: Database,
  pool: Network,
  stream: Boxes,
  memory: Image,
  pipeline: ChartNoAxesCombined,
  retry: CloudLightning,
}
const palettes = [
  ['#ffc6a4', '#ff795e', '#be382d'],
  ['#d4c1ff', '#9b7efc', '#5235ad'],
  ['#a1dcff', '#5ba9ff', '#2354bb'],
  ['#a4ffda', '#46d3ae', '#187962'],
]
export function RoleArt({ index }: { index: number }) {
  const id = useId(),
    [a, b, d] = palettes[index]
  const ink = 'url(#' + id + ')',
    tone = 'url(#' + id + 'b)'
  const cube = (x: number, y: number) => (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <path d="M0 6 11 0 22 6 11 12Z" fill={a} />
      <path d="M0 6 11 12V25L0 19Z" fill={b} />
      <path d="M22 6 11 12V25L22 19Z" fill={d} />
      <path d="M0 6 11 12 22 6 M11 12V25" stroke="#fff" strokeOpacity=".38" fill="none" />
    </g>
  )
  return (
    <svg className="roleArt" viewBox="0 0 64 64" fill="none" aria-hidden>
      <defs>
        <linearGradient id={id} x2=".65" y2="1">
          <stop stopColor={a} />
          <stop offset=".5" stopColor={b} />
          <stop offset="1" stopColor={d} />
        </linearGradient>
        <linearGradient id={id + 'b'}>
          <stop stopColor={b} />
          <stop offset=".23" stopColor={a} />
          <stop offset=".57" stopColor={b} />
          <stop offset="1" stopColor={d} />
        </linearGradient>
      </defs>
      {index === 0 &&
        [31, 16].map((y) => (
          <g key={y} transform={'translate(0 ' + y + ')'}>
            <path d="m6 4 25-11 26 11v10l-26 13L6 14Z" fill={tone} />
            <path d="M31 17 57 4V14L31 27Z" fill={d} />
            <path d="m6 4 25-12 26 12-26 13Z" fill={ink} stroke={a} strokeWidth=".8" />
            <path d="M11 12l12 6" stroke="#fff" opacity=".75" strokeLinecap="round" />
            <circle cx="50" cy="12" r="1.6" fill="white" />
            {y === 16 && (
              <path
                d="m27 1-7 3 7 4m9 0 7-4-7-3m-2-2-5 11"
                stroke="#fff"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
              />
            )}
          </g>
        ))}
      {index === 1 &&
        [39, 26, 13].map((y, i) => (
          <g key={y} transform={'translate(0 ' + y + ')'}>
            <path d="M10 4V13a22 8 0 0 0 44 0V4Z" fill={tone} />
            <ellipse
              cx="32"
              cy="4"
              rx="22"
              ry="8"
              fill={i === 2 ? ink : d}
              stroke={a}
              strokeWidth=".85"
            />
            <path d="M45 15l4-2" stroke="#fff" strokeLinecap="round" />
          </g>
        ))}
      {index === 2 && (
        <>
          <path d="M31 5 55 14V32Q54 50 31 60Q9 50 8 31V14Z" fill={tone} />
          <path d="M31 6 53 15V30Q52 46 31 56Q11 46 10 30V15Z" fill={ink} stroke={a} />
          <path d="M31 11 48 18V30Q48 43 31 51Q14 43 14 30V18Z" fill={d} opacity=".55" />
          <path
            d="M17 31h7l4-9 6 17 4-10h7"
            stroke="white"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {index === 3 && (
        <>
          {cube(6, 28)}
          {cube(34, 28)}
          {cube(20, 6)}
        </>
      )}
    </svg>
  )
}

function BankCard({ back, id }: { back: boolean; id: string }) {
  return (
    <g transform={back ? 'translate(147 42) rotate(13 92 56)' : 'translate(95 65) rotate(-12 92 56)'}>
      <rect y="4" width="184" height="112" rx="13" fill={back ? '#393078' : '#822535'} />
      <rect
        width="184"
        height="112"
        rx="13"
        fill={'url(#' + id + (back ? 'violet' : 'coral') + ')'}
        stroke={back ? '#ccbcff' : '#ffb1a0'}
        strokeWidth="1.3"
      />
      <g clipPath={'url(#' + id + 'clip)'} fill="none">
        {Array.from({ length: 15 }, (_, i) => (
          <path
            key={i}
            d={'M' + (20 + i * 7) + ' -15 q-9 58 74 75 t83 79'}
            stroke="white"
            opacity=".13"
            strokeWidth=".8"
          />
        ))}
        <path d="M0 0h165L0 70Z" fill="white" opacity=".08" />
      </g>
      {back ? (
        <>
          <path d="M0 20H184V45H0Z" fill="#251f57" opacity=".78" />
          <rect x="16" y="55" width="149" height="17" fill="#e6e0ff" opacity=".84" />
        </>
      ) : (
        <>
          <path
            d="M15 21h6l4-10 6 20 4-11h6"
            stroke="white"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x="17"
            y="43"
            width="28"
            height="21"
            rx="4"
            fill={'url(#' + id + 'gold)'}
            stroke="#ffefc0"
          />
          <path
            d="M18 50h8l3-6m-11 13h8l3 6m15-13h-8l-3-6m11 13h-8l-3 6M26 50v7h10v-7Z"
            fill="none"
            stroke="#b57030"
            strokeWidth=".8"
          />
          <path
            d="M53 49q3 4 0 8m3-11q6 7 0 14m3-17q9 10 0 20"
            stroke="#fff"
            fill="none"
            opacity=".83"
            strokeLinecap="round"
          />
          <g fill="#fff">
            {[0, 1, 2].map((g) =>
              [0, 1, 2, 3].map((i) => (
                <circle key={g * 4 + i} cx={19 + g * 34 + i * 6} cy="80" r="1.65" />
              )),
            )}
          </g>
          <rect x="16" y="92" width="49" height="4" rx="2" fill="white" opacity=".6" />
          <circle cx="144" cy="89" r="11" fill="white" opacity=".65" />
          <circle cx="156" cy="89" r="11" fill="white" opacity=".5" />
          <path
            d="M146 18h20m-11 6h11"
            stroke="#fff"
            strokeWidth="3"
            opacity=".6"
            strokeLinecap="round"
          />
        </>
      )}
    </g>
  )
}

function ScenarioArt({ kind, id }: { kind: string; id: string }) {
  const paint = (name: string) => 'url(#' + id + name + ')'
  switch (kind) {
    case 'cache':
      return (
        <>
          {[false, true].map((front) => (
            <g
              key={String(front)}
              transform={front ? 'translate(92 133) rotate(-10)' : 'translate(121 20) rotate(6)'}
            >
              <path
                d="M0 41 35 4 Q38 0 46 0 H174 Q187 0 187 13 V74 Q187 87 174 87 H46 Q38 87 35 83 L0 47Z"
                fill="#13283d"
                opacity=".48"
                transform="translate(0 4)"
              />
              <path
                d="M0 41 35 4 Q38 0 46 0 H174 Q187 0 187 13 V74 Q187 87 174 87 H46 Q38 87 35 83 L0 47Z"
                fill={paint(front ? 'mint' : 'coral')}
                stroke="#ffffffb0"
              />
              <circle cx="31" cy="43" r="8" fill="#25304c" stroke="#fffc" strokeWidth="3" />
              <path d="M50 4V84" stroke="#fff9" strokeDasharray="4 5" />
              <text x="63" y="57" fontSize="39" fontWeight="760" fill="white" letterSpacing="-1.5">
                {front ? '₹699' : '₹899'}
              </text>
              {front ? (
                <path
                  d="M29 44C-32 46 -18 -24 66 -56"
                  stroke="#ffd482"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              ) : (
                <path d="M64 56 158 31" stroke="#912d40" strokeWidth="4" strokeLinecap="round" />
              )}
            </g>
          ))}
        </>
      )
    case 'stream':
      return (
        <>
          {[false, true].map((front) => (
            <g
              key={String(front)}
              transform={front ? 'translate(84 55)' : 'translate(194 22) scale(.89)'}
            >
              <path
                d="M0 35 76 69 153 35V107L76 143 0 108Z"
                fill={paint(front ? 'violet' : 'coral')}
                stroke="#fff9"
              />
              <path d="M76 69 153 35V107L76 143Z" fill="#321f6360" />
              <path d="M0 35 76 0 153 35 76 69Z" fill={front ? '#c3b6ff' : '#ffb78c'} stroke="#fff9" />
              <path d="M32 20 49 12 126 47 108 55Z" fill="#fff9" />
              <path d="M108 55 126 47V75L121 74 117 79 113 78 108 82Z" fill="#fffa" />
              <path d="M10 62 60 84V119L10 97Z" fill="#fff" />
              <g transform="translate(16 73) skewY(24)" stroke="#332860">
                {[0, 4, 10, 13, 18, 24, 28, 32, 37].map((x, i) => (
                  <path key={x} d={'M' + x + ' 0v13'} strokeWidth={(i % 3) + 1} />
                ))}
                <path d="M0 18h22M26 18h10" strokeWidth="2" />
              </g>
            </g>
          ))}
        </>
      )
    case 'memory':
      return (
        <>
          {[false, true].map((front) => (
            <g
              key={String(front)}
              transform={front ? 'translate(88 74) rotate(-10)' : 'translate(176 23) rotate(12)'}
            >
              <rect width="160" height="124" y="4" rx="10" fill="#9aabcc" />
              <rect width="160" height="124" rx="10" fill="#fff" />
              <rect x="9" y="9" width="142" height="93" rx="5" fill={paint(front ? 'sky' : 'coral')} />
              <circle cx="119" cy="36" r="15" fill="#ffeda5" />
              <path d="M9 88 51 38 105 102H9Z" fill="#4266b1" />
              <path d="M34 58 51 38 69 59 54 54 48 60 45 55Z" fill="#e7f5ff" />
              <path d="M58 102 106 55 151 91V102Z" fill={paint(front ? 'mint' : 'violet')} />
              <path d="M16 113H53M61 113H80" stroke="#c6cfde" strokeWidth="4" strokeLinecap="round" />
            </g>
          ))}
        </>
      )
    case 'pipeline':
      return (
        <g transform="translate(104 55) rotate(-7 105 66)">
          <rect x="8" y="9" width="210" height="133" rx="15" fill={paint('mint')} />
          <rect width="210" height="133" rx="15" fill="#f6fbff" stroke="#b1c5d6" />
          <path d="M0 37V15Q0 0 15 0H195Q210 0 210 15V37Z" fill={paint('mint')} />
          {[37, 173].map((x) => (
            <g key={x}>
              <circle cx={x} cy="17" r="8" fill="#145664" />
              <rect x={x - 4} y="-11" width="8" height="29" rx="4" fill="#f9faff" stroke="#c4cbe7" />
            </g>
          ))}
          <path d="M16 61H194M16 89H194M16 117H194" stroke="#c7d2db" strokeDasharray="3 4" />
          {[31, 45, 56, 23, 63, 43].map((h, i) => (
            <rect
              key={i}
              x={23 + i * 29}
              y={117 - h}
              width="20"
              height={h}
              rx="4"
              fill={paint(i === 3 ? 'coral' : 'violet')}
            />
          ))}
          <g transform="translate(124 66)">
            <circle r="26" fill="#fffbfa" stroke="#f6957e" strokeWidth="3" />
            <path
              d="M0-15V0L13 6"
              stroke="#b84444"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </g>
      )
    case 'retry':
      return (
        <>
          <path
            id={id + 'cloud'}
            d="M144 155C90 155 88 83 141 78 160 10 252 8 270 81 334 77 337 155 283 155Z"
            fill={paint('violet')}
            stroke="#e0dfff"
            strokeWidth="2"
          />
          <path
            d="M121 105Q128 89 150 89Q161 45 194 43"
            stroke="#ffffff65"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M212 82H253L222 128H251L184 211 200 151H172Z"
            fill="#66386d"
            transform="translate(1 5)"
          />
          <path
            d="M212 82H253L222 128H251L184 211 200 151H172Z"
            fill={paint('gold')}
            stroke="#fff6bf"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M96 125C96 163 128 181 159 181L145 165M159 181 140 193 M322 104C322 75 293 56 271 56L287 44M271 56 284 70"
            stroke="#ff8979"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )
  }
  return null
}

export function Cover({ c }: { c: Incident }) {
  const id = useId(),
    Icon = symbols[c.kind]
  const ticket = c.kind === 'tickets',
    data = c.kind === 'query'
  return (
    <svg className="coverGraphic" viewBox="0 0 420 240" fill="none" aria-hidden>
      <defs>
        <linearGradient id={id + 'coral'} x1="0" y1=".1" x2=".95" y2="1">
          <stop stopColor="#ffaf82" />
          <stop offset=".43" stopColor="#ff7959" />
          <stop offset="1" stopColor="#d53246" />
        </linearGradient>
        <linearGradient id={id + 'violet'} x2="1" y2="1">
          <stop stopColor="#cbcaff" />
          <stop offset=".6" stopColor="#8c78e4" />
          <stop offset="1" stopColor="#5443bc" />
        </linearGradient>
        <linearGradient id={id + 'mint'} x2=".82" y2="1">
          <stop stopColor="#9cebd2" />
          <stop offset=".46" stopColor="#37c19f" />
          <stop offset="1" stopColor="#048570" />
        </linearGradient>
        <linearGradient id={id + 'sky'} x2=".3" y2="1">
          <stop stopColor="#529ee7" />
          <stop offset="1" stopColor="#87f3e6" />
        </linearGradient>
        <linearGradient id={id + 'gold'} x2="1" y2="1">
          <stop stopColor="#ffc268" />
          <stop offset=".58" stopColor="#fff2b6" />
          <stop offset="1" stopColor="#e59b43" />
        </linearGradient>
        <linearGradient id={id + 'tone'} x2=".9" y2=".7">
          <stop stopColor="white" />
          <stop offset=".38" stopColor={c.color} />
          <stop offset="1" stopColor={c.color} stopOpacity=".45" />
        </linearGradient>
        <linearGradient id={id + 'steel'} x2="1" y2=".22">
          <stop stopColor="#8591b1" />
          <stop offset=".44" stopColor="#4d526e" />
          <stop offset=".47" stopColor="#212542" />
          <stop offset="1" stopColor="#464a64" />
        </linearGradient>
        <clipPath id={id + 'clip'}>
          <rect width="184" height="112" rx="13" />
        </clipPath>
      </defs>
      <g stroke="currentColor" opacity=".5" strokeWidth="1.15">
        <path d="M-15 67H62Q74 67 81 79L106 120H157 M-10 174H62L94 142h38 M251 100H336l27-27H445 M248 154H325l35 35H440" />
        <path
          d="M-4 86H62L98 137H165M1 195H58l31-32H145M308 131H380L407 104H431"
          strokeDasharray="3 5"
        />
      </g>
      {[
        [53, 67],
        [70, 166],
        [361, 75],
        [364, 189],
        [283, 37],
        [82, 118],
        [350, 131],
      ].map(([x, y], i) => (
        <g key={x}>
          <circle cx={x} cy={y} r={i % 2 ? 6 : 5} fill={c.color} opacity=".22" />
          <circle cx={x} cy={y} r="2.5" fill={c.color} />
        </g>
      ))}
      <g className="hoverArt">
        {c.kind === 'payments' ? (
          <>
            <BankCard back id={id} />
            <BankCard back={false} id={id} />
          </>
        ) : ticket ? (
          <>
            {[0, 1].map((i) => (
              <g
                key={i}
                transform={
                  i ? 'translate(95 76) rotate(-12 90 50)' : 'translate(145 46) rotate(14 90 50)'
                }
              >
                <path
                  d="M11 0H182Q192 0 192 10V37a11 11 0 0 0 0 22V87Q192 97 182 97H11Q0 97 0 87V59a11 11 0 0 0 0-22V10Q0 0 11 0Z"
                  fill={'url(#' + id + (i ? 'violet' : 'coral') + ')'}
                  stroke="#ffffff90"
                />
                <path d="M127 2V95" stroke="#ffffffa0" strokeDasharray="4 4" />
                <text x="18" y="47" fontSize="33" fill="white" fontWeight="750">
                  12A
                </text>
                <path d="M19 63H86M19 74H67" stroke="#ffffffb0" strokeWidth="5" strokeLinecap="round" />
                {Array.from({ length: 11 }, (_, j) => (
                  <path
                    key={j}
                    d={'M144 ' + (19 + 6 * j) + 'h30'}
                    stroke="#fff"
                    strokeWidth={(j % 3) + 1}
                  />
                ))}
              </g>
            ))}
          </>
        ) : !data && c.kind !== 'pool' ? (
          <ScenarioArt kind={c.kind} id={id} />
        ) : (
          <>
            {[130, 100, 70].map((y, i) => (
              <g key={y} transform={'translate(115 ' + y + ')'}>
                {data ? (
                  <>
                    <path
                      d="M14 0V31a81 27 0 0 0 162 0V0Z"
                      fill={'url(#' + id + 'steel)'}
                      stroke={c.color}
                    />
                    <ellipse
                      cx="95"
                      cy="0"
                      rx="81"
                      ry="27"
                      fill={'url(#' + id + 'tone)'}
                      stroke={c.color}
                    />
                    <circle cx="152" cy="35" r="3" fill="#a0f7ca" />
                  </>
                ) : (
                  <>
                    <path
                      d="M0 10 95-29 190 10V30L95 70 0 30Z"
                      fill={'url(#' + id + 'steel)'}
                      stroke={c.color}
                    />
                    <path
                      d="M0 10 95-30 190 10 95 50Z"
                      fill={i === 2 ? 'url(#' + id + 'tone)' : '#41435c'}
                      stroke={c.color}
                    />
                    <path d="M14 27l48 20" stroke="#cddaf3" strokeWidth="3" strokeLinecap="round" />
                    <circle cx="169" cy="29" r="3" fill="#89ffe1" />
                  </>
                )}
              </g>
            ))}
            {data ? (
              <g transform="translate(178 117) rotate(42)">
                <path d="M0 42V92" stroke="#292747" strokeWidth="19" strokeLinecap="round" />
                <path
                  d="M0 57V92"
                  stroke={'url(#' + id + 'violet)'}
                  strokeWidth="17"
                  strokeLinecap="round"
                />
                <circle r="43" cy="2.5" fill="#293353" stroke="#212741" strokeWidth="7" />
                <circle r="43" fill="#eef7ff" stroke={'url(#' + id + 'sky)'} strokeWidth="7" />
                <g transform="rotate(-42)" strokeLinecap="round">
                  {[0, 90, 180, 270].map((a) => (
                    <path
                      key={a}
                      d="M0 -30v4"
                      stroke="#6795c5"
                      strokeWidth="4"
                      transform={'rotate(' + a + ')'}
                    />
                  ))}
                  <path d="M0 -17V0L15 9" stroke="#293459" strokeWidth="6" strokeLinejoin="round" />
                  <path d="M0 0L-15 -15" stroke="#f36256" strokeWidth="3" />
                  <circle r="5" fill="#f36256" />
                </g>
              </g>
            ) : (
              <g transform="translate(177 43)" stroke="#272945">
                <Icon
                  style={{ width: 66, height: 66 }}
                  width="66"
                  height="66"
                  size={66}
                  color="#21233e"
                  strokeWidth={1.6}
                />
              </g>
            )}
          </>
        )}
        <g transform="translate(300 159) rotate(10)">
          <circle cy="4" r="25" fill="#ac4c21" />
          <circle r="25" fill={'url(#' + id + 'gold)'} stroke="#ffedbe" strokeWidth="1.6" />
          <path d="M0-11V3M0 11V11.1" stroke="#613011" strokeWidth="5" strokeLinecap="round" />
        </g>
      </g>
      {[
        [88, 53],
        [336, 114],
        [265, 202],
      ].map(([x, y]) => (
        <path
          key={x}
          transform={'translate(' + x + ' ' + y + ')'}
          d="M0-9Q1-1 8 0Q1 1 0 9Q-1 1-8 0Q-1-1 0-9"
          fill={c.color}
        />
      ))}
    </svg>
  )
}
