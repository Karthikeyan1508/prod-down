import { ChevronDown, Globe } from 'lucide-react'
import { htmlLanguage, locales } from './languages.mjs'
import type { Lang } from './model'

export function LanguageOptions({ customer = false }: { customer?: boolean }) {
  return Object.entries(locales).map(([code, { label, name }]) =>
    customer && code === 'en-IN' ? null : (
      <option key={code} value={code}>
        {label === name ? name : label + ' · ' + name}
      </option>
    ),
  )
}

export function TeamLanguage({ value, onChange }: { value: Lang; onChange: (code: Lang) => void }) {
  const current = locales[value] || locales['en-IN']
  return (
    <label className="select teamLanguage" title={'Team language · ' + current.name}>
      <Globe />
      <b aria-hidden="true" lang={htmlLanguage(value)}>
        {current.label}
      </b>
      <select
        aria-label="Team language"
        value={value}
        onChange={(e) => onChange(e.target.value as Lang)}
      >
        <LanguageOptions />
      </select>
      <ChevronDown />
    </label>
  )
}
