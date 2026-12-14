import { useMemo, type CSSProperties } from 'react'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { dateToIso } from '../../../shared/iso-date'
import type { DatePickerConfig } from '../config/datepicker-config'
import { registerDatePickerLocales } from '../config/datepicker-locales'
import '../styles/datepicker-theme.css'
import { isoToDateOrNull, toRangeValue, toSingleValue, type DatePickerValue } from '../mapping/datepicker-value'
import { combineFilterDate, type DeveloperDatePickerProps } from '../mapping/developer-props'
import { mapConfig } from '../mapping/map-config'

registerDatePickerLocales()

type DateRange = [Date | null, Date | null]

export type DatePickerInputProps = {
  /** A config that has passed validation. */
  config: DatePickerConfig
  /** ISO `YYYY-MM-DD` value; a `[start, end]` pair when the config selects a range. */
  value: DatePickerValue
  onChange: (value: DatePickerValue) => void
  /** Set on the text input, so a `<label htmlFor>` can point at it. */
  inputId?: string
  /** The developer's own react-datepicker props, already filtered by splitDeveloperProps. */
  developerProps?: DeveloperDatePickerProps
}

/**
 * Controlled react-datepicker for a validated config. Takes and returns ISO
 * strings; Date objects exist only inside this adapter.
 */
export function DatePickerInput({ config, value, onChange, inputId, developerProps }: DatePickerInputProps) {
  const { props, themeStyle } = useMemo(() => mapConfig(config), [config])
  const { selectsRange, filterDate: configFilterDate, ...configProps } = props
  const { filterDate: developerFilterDate, ...otherDeveloperProps } = developerProps ?? {}
  // The two sets never overlap (the config wins over developer props); the config's props come last anyway.
  const commonProps = {
    ...otherDeveloperProps,
    ...configProps,
    filterDate: combineFilterDate(configFilterDate, developerFilterDate),
  }
  // Remount on every config change so the picker opens like a fresh page load
  // (react-datepicker keeps its visible month in internal state).
  const pickerKey = useMemo(() => JSON.stringify(config), [config])

  if (selectsRange) {
    const [start, end] = toRangeValue(value)
    const startDate = isoToDateOrNull(start)
    return (
      <div className="ardp-theme" style={themeStyle as CSSProperties}>
        <DatePicker
          key={pickerKey}
          {...commonProps}
          id={inputId}
          selectsRange
          selected={startDate}
          startDate={startDate}
          endDate={isoToDateOrNull(end)}
          onChange={([newStart, newEnd]: DateRange) => onChange([toIsoOrNull(newStart), toIsoOrNull(newEnd)])}
        />
      </div>
    )
  }

  return (
    <div className="ardp-theme" style={themeStyle as CSSProperties}>
      <DatePicker
        key={pickerKey}
        {...commonProps}
        id={inputId}
        selected={isoToDateOrNull(toSingleValue(value))}
        onChange={(date: Date | null) => onChange(toIsoOrNull(date))}
      />
    </div>
  )
}

function toIsoOrNull(date: Date | null): string | null {
  return date ? dateToIso(date) : null
}
