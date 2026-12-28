import { useId } from 'react'
import { type Name } from './model'

export function Avatar({ who }: { who: Name | 'You' | 'Rahul' | 'Passenger' }) {
  const id = useId()
  const [bg, skin, shade, hair, shirt] = {
    Meera: ['#ffc19c', '#ba7246', '#874329', '#251a20', '#873b37'],
    Priya: ['#a4dbd3', '#e19a65', '#984c35', '#271827', '#97619d'],
    Arjun: ['#a9bbeb', '#c67c4a', '#7d3f27', '#211c26', '#435880'],
    Ananya: ['#e5aad4', '#cb8453', '#8c432f', '#2d202a', '#49446d'],
    Rahul: ['#b6acff', '#df9a5c', '#b9623b', '#362534', '#6045ac'],
    Passenger: ['#84daed', '#c98658', '#8d4e30', '#362333', '#254c68'],
    You: ['#bbcda1', '#b77850', '#8b472c', '#231e26', '#464436'],
  }[who]
  const boy = ['Rahul', 'Arjun', 'You'].includes(who)
  return (
    <svg className="avatar" viewBox="0 0 48 48" aria-hidden>
      <defs>
        <linearGradient id={id} x2=".8" y2="1">
          <stop stopColor={bg} />
          <stop offset="1" stopColor={bg} stopOpacity=".69" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" fill={'url(#' + id + ')'} />
      <path
        d={boy ? 'M12 24Q8 7 22 7Q39 4 36 25Z' : 'M7 42Q10 35 10 23Q8 6 23 5Q38 4 38 23Q39 37 42 42Z'}
        fill={hair}
      />
      {who === 'Priya' && <circle cx="25" cy="7" r="7" fill={hair} />}
      <path d="M3 50Q5 36 23 36Q43 36 45 50" fill={shirt} />
      <path d="M20 29V37Q24 44 29 37V29" fill={shade} />
      <g fill={skin}>
        <ellipse cx="13" cy="24" rx="2.25" ry="3.75" />
        <ellipse cx="35" cy="24" rx="2.25" ry="3.75" />
        <path d="M13 20Q13 9 24 9Q36 9 35 20L34 28Q31 35 24 35Q17 35 14 28Z" />
      </g>
      <path
        fill={hair}
        d={
          boy
            ? 'M12 22L9 13Q7 7 14 8Q18 2 24 5Q35 0 38 11L35 22L31 14Q25 18 15 14Z'
            : who === 'Meera'
              ? 'M12 26Q4 5 24 6Q39 4 36 25Q31 18 31 11Q25 17 14 18Z'
              : 'M11 24Q6 6 24 6Q40 6 37 24L33 17Q25 15 24 10Q22 15 15 17Z'
        }
      />
      {who === 'Arjun' && (
        <path fill={hair} d="M13 24Q19 31 24 28Q30 30 35 24Q34 36 24 36Q14 36 13 24" />
      )}
      <path
        d="M16 20q3-2 5-1M27 19q3-1 5 1"
        stroke={hair}
        strokeWidth="1.3"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M24 21l-1.4 5h2" stroke={shade} strokeLinecap="round" fill="none" />
      <g fill={hair}>
        <ellipse cx="19" cy="23" rx="1.2" ry="1.55" />
        <ellipse cx="29" cy="23" rx="1.2" ry="1.55" />
      </g>
      <path
        d="M20.6 28.6q3.4 3.8 7 0"
        stroke={who === 'Arjun' ? '#fbd6b8' : '#722f2a'}
        strokeWidth="1.2"
        strokeLinecap="round"
        fill="white"
      />
      {(who === 'Arjun' || who === 'Meera') && (
        <g stroke="#302531" strokeWidth="1.2" fill="#bcdffc" fillOpacity=".1">
          <rect x="13.9" y="20" width="9" height="6.7" rx="2.4" />
          <rect x="25.1" y="20" width="9" height="6.7" rx="2.4" />
          <path d="M23 22h2" />
        </g>
      )}
      {!boy && (
        <g fill="#ffdf86">
          <circle cx="12.3" cy="28.5" r="1.6" />
          <circle cx="35.6" cy="28.5" r="1.6" />
        </g>
      )}
    </svg>
  )
}

export function ServerArt() {
  return (
    <svg className="machine" viewBox="0 0 100 92" aria-hidden>
      <defs>
        <linearGradient id="slab" x2="1" y2=".3">
          <stop stopColor="#4d5673" />
          <stop offset=".48" stopColor="#333b55" />
          <stop offset=".51" stopColor="#192136" />
          <stop offset="1" stopColor="#232942" />
        </linearGradient>
        <linearGradient id="cap" x2="1" y2=".5">
          <stop stopColor="#838fab" />
          <stop offset="1" stopColor="#424d67" />
        </linearGradient>
      </defs>
      {[40, 21, 2].map((v, i) => (
        <g key={i} transform={'translate(0 ' + v + ')'}>
          <path
            d="M9 21L50 5L91 21V32Q91 35 87 37L54 50Q50 52 46 50L13 37Q9 35 9 32Z"
            stroke="#8897bb"
            strokeWidth=".85"
            fill="url(#slab)"
          />
          <path
            d="M12 17L45 3Q50 1 55 3L88 17Q94 20 88 23L55 37Q50 39 45 37L12 23Q6 20 12 17Z"
            stroke="#acbad7"
            strokeWidth="1.2"
            fill="url(#cap)"
          />
          <path d="M17 29l16 6.6" stroke="#a2b3d9" opacity=".7" strokeLinecap="round" strokeWidth="2" />
          <circle cx="82" cy="30" r="2" fill="#63ffbd" />
          <circle cx="76" cy="32.5" r="1.5" fill="#99e8ff" />
        </g>
      ))}
      <path
        d="M40 16l-8 5 10 4m18-9 8 5-10 4m-3-12L45 28"
        stroke="#e5ebff"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeWidth="2.6"
      />
    </svg>
  )
}
export function DbArt({ alert }: { alert: boolean }) {
  return (
    <svg className={'machine ' + (alert ? 'danger' : 'ok')} viewBox="0 0 100 92" aria-hidden>
      <defs>
        <linearGradient id="barrel">
          <stop stopColor="currentColor" stopOpacity=".42" />
          <stop offset=".17" stopColor="currentColor" stopOpacity=".7" />
          <stop offset=".72" stopColor="currentColor" stopOpacity=".25" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".48" />
        </linearGradient>
      </defs>
      {[49, 28, 7].map((v, i) => (
        <g key={i} transform={'translate(0 ' + v + ')'} stroke="currentColor" strokeWidth="1.5">
          <path d="M15 13V30a35 12 0 0 0 70 0V13Z" fill="#151822" />
          <path d="M15 13V30a35 12 0 0 0 70 0V13Z" fill="url(#barrel)" />
          <ellipse cx="50" cy="13" rx="35" ry="12" fill="#26212b" />
          <ellipse cx="50" cy="13" rx="35" ry="12" fill="currentColor" opacity={i === 2 ? 0.68 : 0.42} />
          <path d="M22 28l.1 0" strokeWidth="3" strokeLinecap="round" stroke="#fff1e8" />
        </g>
      ))}
      <ellipse cx="50" cy="20" rx="34" ry="11.7" stroke="#fff" opacity=".5" fill="none" />
    </svg>
  )
}
