import { useState } from 'react'
import type { ComponentPreviewProps } from '../../../engine/component-adapter'
import type { DatePickerConfig } from '../config/datepicker-config'
import { DatePickerInput } from './datepicker-input'
import { toRangeValue, toSingleValue, type DatePickerValue } from '../mapping/datepicker-value'

/** Renders react-datepicker for a validated config and shows the picked value as ISO. */
export function DatePickerPreview({ config }: ComponentPreviewProps<DatePickerConfig>) {
  const [value, setValue] = useState<DatePickerValue>(null)

  return (
    <div>
      <DatePickerInput config={config} value={value} onChange={setValue} />
      <p className="ardp-preview__value" data-testid="picked-value">
        Picked: {formatValue(config, value)}
      </p>
    </div>
  )
}

function formatValue(config: DatePickerConfig, value: DatePickerValue): string {
  if (config.selectsRange) {
    const [start, end] = toRangeValue(value)
    return `${start ?? 'none'} to ${end ?? 'none'}`
  }
  return toSingleValue(value) ?? 'none'
}
