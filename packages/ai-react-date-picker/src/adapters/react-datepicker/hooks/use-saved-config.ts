import { useEffect, useMemo, useRef } from 'react'
import { describeIssue, type ValidationIssue } from '../../../engine/validation/validation-types'
import type { DatePickerConfig } from '../config/datepicker-config'
import { validateDatePickerConfig } from '../config/validate-datepicker-config'

/** Used when the saved config is invalid: react-datepicker's own defaults. */
const FALLBACK_CONFIG: DatePickerConfig = {}

/** The saved config if it is valid, else the fallback; invalid configs are reported once per distinct set of problems. */
export function useSavedConfig(
  id: string,
  config: unknown,
  onConfigError: ((errors: ValidationIssue[]) => void) | undefined,
): DatePickerConfig {
  const validation = useMemo(() => validateDatePickerConfig(config), [config])
  // A config parsed from storage is often a new object on every render, so
  // report by content: the same problems are warned about only once.
  const errorsKey = validation.valid ? '' : JSON.stringify(validation.errors)
  // Latest callback, so a new function each render does not report the same errors again.
  const onConfigErrorRef = useRef(onConfigError)
  useEffect(() => {
    onConfigErrorRef.current = onConfigError
  })

  useEffect(() => {
    if (!errorsKey) return
    const errors = JSON.parse(errorsKey) as ValidationIssue[]
    console.warn(
      `AiReactDatePicker "${id}": the saved config is invalid, so default settings are used.\n` +
        errors.map((issue) => `- ${describeIssue(issue)}`).join('\n'),
    )
    onConfigErrorRef.current?.(errors)
  }, [errorsKey, id])

  return validation.valid ? validation.config : FALLBACK_CONFIG
}
