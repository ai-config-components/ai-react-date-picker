import { useEffect } from 'react'
import { splitDeveloperProps, type DeveloperDatePickerProps } from '../mapping/developer-props'

/** The developer props that may reach the picker; any others are dropped with one warning per distinct set. */
export function useDeveloperProps(
  id: string,
  datePickerProps: DeveloperDatePickerProps | undefined,
): DeveloperDatePickerProps {
  const { accepted, blocked } = splitDeveloperProps(datePickerProps)
  const blockedKey = blocked.length ? JSON.stringify(blocked) : ''

  useEffect(() => {
    if (!blockedKey) return
    const dropped = JSON.parse(blockedKey) as { name: string; why: string }[]
    console.warn(
      `AiReactDatePicker "${id}": these datePickerProps are not used.\n` +
        dropped.map(({ name, why }) => `- ${name}: ${why}`).join('\n'),
    )
  }, [blockedKey, id])

  return accepted
}
