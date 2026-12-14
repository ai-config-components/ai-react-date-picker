import { useState } from 'react'
import {
  AiReactDatePicker,
  type ConfigVersion,
  type DatePickerConfig,
  type DeveloperDatePickerProps,
} from 'ai-react-date-picker'
import { DEFAULT_CONFIG } from '@package-src/adapters/react-datepicker/config/default-config'
import { dateToIso } from '@package-src/shared/iso-date'
import { CHAT_ENDPOINT, CONFIG_KEY, PICKER_ID, SAVE_DELAY_MS, VERSIONS_KEY } from '../constants/demo-data'
import { bookedDates } from '../utils/booked-dates'
import { load } from '../utils/local-storage'
import './config-mode-page.css'

type ConfigModePageProps = {
  /** Example requests offered under the chat's request box. */
  suggestions?: readonly string[]
}

/**
 * Demo of config mode: against the sample host in development (`/api` is proxied to it),
 * or the scripted chat on the public site.
 * "Saving" writes the config and the version history to local storage, as a
 * customer would write them to their database. It returns a promise and takes a
 * moment, as a request to a server would, so Keep waits; it can be made to fail.
 */
export function ConfigModePage({ suggestions }: ConfigModePageProps) {
  const [savedConfig, setSavedConfig] = useState<unknown>(() => load(CONFIG_KEY) ?? DEFAULT_CONFIG)
  const [versions, setVersions] = useState<unknown[]>(() => {
    const stored = load(VERSIONS_KEY)
    return Array.isArray(stored) ? stored : []
  })

  const [failNextSave, setFailNextSave] = useState(false)

  // Worked out once, when the page opens, so the booked days stay put while the admin works.
  const [booked] = useState(() => bookedDates(new Date()))

  const handleSave = async (config: DatePickerConfig, newVersions: ConfigVersion<DatePickerConfig>[]) => {
    // Development only: on the public site this would be noise in every visitor's console.
    if (import.meta.env.DEV) console.info('onSave', config, newVersions)
    await new Promise((resolve) => setTimeout(resolve, SAVE_DELAY_MS))
    if (failNextSave) {
      setFailNextSave(false)
      throw new Error('The demo was asked to fail this save, so nothing was stored.')
    }
    const allVersions = [...versions, ...newVersions]
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config))
    localStorage.setItem(VERSIONS_KEY, JSON.stringify(allVersions))
    setSavedConfig(config)
    setVersions(allVersions)
  }

  const [events, setEvents] = useState<string[]>([])
  const logEvent = (text: string) =>
    setEvents((previous) => [`${new Date().toLocaleTimeString()} ${text}`, ...previous].slice(0, 5))

  // The developer's half: code the AI never sees or changes; where both set a prop, the config wins.
  // The booked days are the developer's rule from their own data; the admin's settings still apply too.
  const datePickerProps: DeveloperDatePickerProps = {
    name: 'demoDate',
    filterDate: (date) => !booked.includes(dateToIso(date)),
    onCalendarOpen: () => logEvent('onCalendarOpen'),
    onMonthChange: (date) => logEvent(`onMonthChange: ${dateToIso(date).slice(0, 7)}`),
  }

  const handleReset = () => {
    localStorage.removeItem(CONFIG_KEY)
    localStorage.removeItem(VERSIONS_KEY)
    setSavedConfig(DEFAULT_CONFIG)
    setVersions([])
  }

  return (
    <div className="config-mode-page">
      <div className="config-mode-page__picker demo-card">
        <AiReactDatePicker
          id={PICKER_ID}
          mode="config"
          config={savedConfig}
          versions={versions}
          endpoint={CHAT_ENDPOINT}
          suggestions={suggestions}
          onSave={handleSave}
          datePickerProps={datePickerProps}
        />
      </div>
      <section className="config-mode-page__saved demo-card" aria-label="Saved config">
        <h2>Saved config (what onSave received)</h2>
        <pre className="demo-code">{JSON.stringify(savedConfig, null, 2)}</pre>
        <p className="config-mode-page__storage">
          <span>
            {versions.length} stored version{versions.length === 1 ? '' : 's'} (in this browser&rsquo;s local storage).
          </span>
          <button type="button" className="demo-button" onClick={handleReset}>
            Reset demo storage
          </button>
        </p>
        <label className="config-mode-page__fail-save">
          <input type="checkbox" checked={failNextSave} onChange={(event) => setFailNextSave(event.target.checked)} />
          Make the next save fail (to see what the admin sees)
        </label>
      </section>
      <section className="config-mode-page__developer demo-card" aria-label="Developer props">
        <h2>Developer props (in code)</h2>
        <p>
          Fully booked, blocked by the developer&rsquo;s <code>filterDate</code>: {booked.join(', ')}. The
          admin&rsquo;s blocked weekdays still apply; a date is pickable only if both allow it.
        </p>
        <p>
          Callbacks: <code>onMonthChange</code>, and <code>onCalendarOpen</code> once the calendar is a popup (ask
          the chat to stop showing it always open).
        </p>
        <ul className="config-mode-page__log" aria-label="Callback log">
          {events.length === 0 ? <li>No callbacks yet.</li> : events.map((text, index) => <li key={index}>{text}</li>)}
        </ul>
      </section>
    </div>
  )
}
