import { useEffect, useMemo, useRef, useState } from 'react'
import type { ConfigValidator } from '../../validation/create-config-validator'
import { withVersion } from '../../validation/schema-version'
import { describeIssue } from '../../validation/validation-types'
import {
  findUndoTarget,
  formatSavedAt,
  newestFirst,
  readVersions,
  STARTING_SUMMARY,
  type ConfigVersion,
  type ListedVersion,
} from '../../versions/config-version'
import { chatErrorMessage } from '../utils/chat-error-message'
import { sendConfigChat, type ConfigChatHeaders } from '../services/config-chat-client'

/** One line of the chat transcript. Kept in memory only; nothing of it is sent to the server. */
export type ChatEntry = {
  id: number
  from: 'admin' | 'assistant'
  /** `change` previewed a config; `info` is a note such as "Kept."; `problem` covers "not supported" and errors. */
  tone: 'request' | 'change' | 'info' | 'problem'
  text: string
  details?: string[]
}

export type UseConfigChatOptions<TConfig> = {
  componentType: string
  endpoint: string
  /** The saved config the chat starts from; already validated. */
  savedConfig: TConfig
  /** The same validator render mode uses; every returned config passes it before it is previewed. */
  validate: ConfigValidator<TConfig>
  /**
   * Called on Keep with the config and the versions to add, oldest first:
   * usually one, two on the first Keep (the starting config, then the new one).
   * When it returns a promise, Keep waits for it; when that rejects (or onSave
   * throws), nothing is kept and the preview stays.
   */
  onSave: (config: TConfig, newVersions: ConfigVersion<TConfig>[]) => void | Promise<void>
  /** The customer's stored versions, as loaded from storage; validated here. */
  versions?: unknown
  /** The settings version written into every config Keep saves, including those in new versions. */
  configVersion?: number
  headers?: ConfigChatHeaders
  timeoutMs?: number
}

export type ConfigChat<TConfig> = {
  /** What the component shows: the pending preview, else the kept config. */
  shownConfig: TConfig
  /** True while a previewed config waits for Keep or Discard. */
  hasPreview: boolean
  /** The config Keep last saved, or the saved config from props. */
  keptConfig: TConfig
  /** True while a chat request is in flight. */
  busy: boolean
  /** True while Keep waits for onSave's promise. Every control waits too. */
  saving: boolean
  entries: ChatEntry[]
  /** Stored versions plus those kept in this session, newest first. */
  versions: ListedVersion<TConfig>[]
  /** The version Undo would preview, if any. */
  undoTarget: ListedVersion<TConfig> | undefined
  /** Previews a version; Keep then saves it as a new version. */
  restore: (version: ListedVersion<TConfig>) => void
  undo: () => void
  send: (request: string) => void
  cancel: () => void
  keep: () => void
  discard: () => void
}

type Preview<TConfig> = {
  config: TConfig
  /** Summaries of the stacked changes; Keep joins them into the version's summary. */
  summaries: string[]
}

/**
 * Config mode's state: the kept config, an optional preview on top of it, the
 * transcript, the request in flight and the version history. A new request
 * builds on the preview, so changes can be stacked; Keep saves them all as one
 * version, Discard drops them all. On any error or "not supported" the shown
 * config does not change. Restore and Undo preview an earlier version the same
 * way. Versions live in the customer's storage, passed in and out through props.
 */
export function useConfigChat<TConfig>({
  componentType,
  endpoint,
  savedConfig,
  validate,
  onSave,
  versions,
  configVersion,
  headers,
  timeoutMs,
}: UseConfigChatOptions<TConfig>): ConfigChat<TConfig> {
  // Set by Keep. Cleared when a different saved config comes in through props, which then wins.
  const [kept, setKept] = useState<{ config: TConfig } | null>(null)
  const [preview, setPreview] = useState<Preview<TConfig> | null>(null)
  const [entries, setEntries] = useState<ChatEntry[]>([])
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedKey, setSavedKey] = useState(() => JSON.stringify(savedConfig))
  // Versions kept in this session. Cleared when different versions come in through props, which then win.
  const [sessionVersions, setSessionVersions] = useState<ConfigVersion<TConfig>[]>([])
  const [versionsKey, setVersionsKey] = useState(() => JSON.stringify(versions ?? null))
  const inFlight = useRef<AbortController | null>(null)
  const nextId = useRef(1)
  // A save that settles after unmount must not set state.
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // Adjusting state during render: the customer passed a new saved config or new versions.
  const currentSavedKey = JSON.stringify(savedConfig)
  if (currentSavedKey !== savedKey) {
    setSavedKey(currentSavedKey)
    setKept(null)
  }
  // Compared by content, because versions parsed from storage are often a new array on every render.
  const currentVersionsKey = JSON.stringify(versions ?? null)
  if (currentVersionsKey !== versionsKey) {
    setVersionsKey(currentVersionsKey)
    setSessionVersions([])
  }

  const stored = useMemo(
    () => readVersions(JSON.parse(currentVersionsKey) as unknown, validate),
    [currentVersionsKey, validate],
  )
  useEffect(() => {
    if (stored.notAList) console.warn('Config mode: "versions" is not a list, so it is ignored.')
  }, [stored.notAList])

  // On unmount: cancel, and forget the request so its result is ignored.
  useEffect(
    () => () => {
      inFlight.current?.abort()
      inFlight.current = null
    },
    [],
  )

  const keptConfig = kept ? kept.config : savedConfig
  const shownConfig = preview ? preview.config : keptConfig
  const listedVersions = useMemo(
    () =>
      newestFirst<ListedVersion<TConfig>>([
        ...sessionVersions.map((version) => ({ ...version, problems: [] })),
        ...stored.versions,
      ]),
    [sessionVersions, stored.versions],
  )
  const undoTarget = findUndoTarget(listedVersions, keptConfig)

  const addEntry = (entry: Omit<ChatEntry, 'id'>) => {
    const id = nextId.current++
    setEntries((previous) => [...previous, { ...entry, id }])
  }

  const send = (request: string) => {
    const text = request.trim()
    if (!text || saving) return

    inFlight.current?.abort()
    const controller = new AbortController()
    inFlight.current = controller
    addEntry({ from: 'admin', tone: 'request', text })
    setBusy(true)
    // The request builds on this preview; Keep, Discard and Restore wait while it is in flight.
    const basePreview = preview

    void sendConfigChat({
      endpoint,
      body: { componentType, request: text, currentConfig: shownConfig },
      headers,
      timeoutMs,
      signal: controller.signal,
    }).then((result) => {
      if (inFlight.current !== controller) return // superseded or unmounted
      inFlight.current = null
      setBusy(false)

      switch (result.kind) {
        case 'cancelled':
          addEntry({ from: 'assistant', tone: 'info', text: 'Cancelled. Nothing changed.' })
          return
        case 'not-supported':
          addEntry({ from: 'assistant', tone: 'problem', text: result.message })
          return
        case 'error': {
          const { message, details } = chatErrorMessage(result)
          addEntry({ from: 'assistant', tone: 'problem', text: message, details })
          return
        }
        case 'config': {
          const validation = validate(result.config)
          if (!validation.valid) {
            addEntry({
              from: 'assistant',
              tone: 'problem',
              text: 'The assistant suggested settings that are not valid, so nothing changed. Try rephrasing your request.',
              details: validation.errors.map(describeIssue),
            })
            return
          }
          setPreview({ config: validation.config, summaries: [...(basePreview?.summaries ?? []), result.summary] })
          addEntry({
            from: 'assistant',
            tone: 'change',
            text: result.summary,
            details: validation.warnings.map((warning) => warning.message),
          })
        }
      }
    })
  }

  const cancel = () => {
    const controller = inFlight.current
    if (!controller) return
    controller.abort()
    // Keep inFlight pointing at it, so the cancelled result is still reported once.
  }

  // While a request is in flight it builds on the preview, so the preview stays until it answers.
  const keep = () => {
    if (!preview || busy || saving) return
    // Every saved config records its settings version; the server's answer never carries one.
    const stamp = (config: TConfig) => (configVersion === undefined ? config : withVersion(config, configVersion))
    const config = stamp(preview.config)
    const now = new Date()
    const newVersion: ConfigVersion<TConfig> = {
      savedAt: now.toISOString(),
      summary: preview.summaries.join(' '),
      config,
    }
    // With no history yet, also record the config the admin started from, so this Keep can be undone.
    // It is dated a millisecond earlier so it sorts before the new version.
    const newVersions: ConfigVersion<TConfig>[] =
      listedVersions.length === 0
        ? [
            { savedAt: new Date(now.getTime() - 1).toISOString(), summary: STARTING_SUMMARY, config: stamp(keptConfig) },
            newVersion,
          ]
        : [newVersion]

    const saved = () => {
      if (!mounted.current) return
      setSaving(false)
      setKept({ config })
      setPreview(null)
      setSessionVersions((previous) => [...previous, ...newVersions])
      addEntry({ from: 'assistant', tone: 'info', text: 'Kept. The new settings are saved.' })
    }
    // The change stays a preview, so Keep can be tried again; the customer's own error message says why.
    const failed = (error: unknown) => {
      if (!mounted.current) return
      setSaving(false)
      console.error('Config mode: onSave failed, so nothing was kept.', error)
      addEntry({
        from: 'assistant',
        tone: 'problem',
        text: 'The settings were not saved, so the change is still a preview. Try Keep again.',
        details: saveErrorDetails(error),
      })
    }

    let result: void | Promise<void>
    try {
      result = onSave(config, newVersions)
    } catch (error) {
      failed(error)
      return
    }
    if (isPromiseLike(result)) {
      setSaving(true)
      result.then(saved, failed)
    } else {
      saved()
    }
  }

  const discard = () => {
    if (!preview || busy || saving) return
    setPreview(null)
    addEntry({ from: 'assistant', tone: 'info', text: 'Discarded. The picker is back to the saved settings.' })
  }

  const restore = (version: ListedVersion<TConfig>) => {
    if (busy || saving || version.config === null) return
    const time = formatSavedAt(version.savedAt)
    setPreview({ config: version.config, summaries: [`Restored the version from ${time} (“${version.summary}”).`] })
    addEntry({
      from: 'assistant',
      tone: 'change',
      text: `Showing the version from ${time} (“${version.summary}”). Keep it to save it again, or Discard.`,
    })
  }

  const undo = () => {
    if (undoTarget) restore(undoTarget)
  }

  return {
    shownConfig,
    hasPreview: preview !== null,
    keptConfig,
    busy,
    saving,
    entries,
    versions: listedVersions,
    undoTarget,
    restore,
    undo,
    send,
    cancel,
    keep,
    discard,
  }
}

function isPromiseLike(value: unknown): value is PromiseLike<void> {
  return typeof value === 'object' && value !== null && typeof (value as PromiseLike<void>).then === 'function'
}

/** The error's own message, if it has one, for the admin to read under the failure. */
function saveErrorDetails(error: unknown): string[] {
  if (error instanceof Error && error.message.trim()) return [error.message]
  if (typeof error === 'string' && error.trim()) return [error]
  return []
}
