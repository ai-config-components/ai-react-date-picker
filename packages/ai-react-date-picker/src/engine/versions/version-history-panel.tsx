import { formatSavedAt, sameConfig, type ListedVersion } from './config-version'
import './version-history-panel.css'

type VersionHistoryPanelProps<TConfig> = {
  /** Newest first. */
  versions: ListedVersion<TConfig>[]
  /** The saved settings; the newest version that matches them is marked "Current". */
  keptConfig: TConfig
  /** False when no earlier version differs from the saved settings. */
  canUndo: boolean
  /** Restore and Undo wait while a chat request is in flight. */
  busy: boolean
  onUndo: () => void
  onRestore: (version: ListedVersion<TConfig>) => void
}

/** Config mode's version history: every kept config, newest first, with Undo and Restore. Both preview first. */
export function VersionHistoryPanel<TConfig>({
  versions,
  keptConfig,
  canUndo,
  busy,
  onUndo,
  onRestore,
}: VersionHistoryPanelProps<TConfig>) {
  const matchesKept = versions.map((version) => version.config !== null && sameConfig(version.config, keptConfig))
  const currentIndex = matchesKept.indexOf(true)

  return (
    <section className="ardp-history" aria-label="Version history">
      <div className="ardp-history__header">
        <h3 className="ardp-history__title">Versions</h3>
        <button type="button" onClick={onUndo} disabled={busy || !canUndo}>
          Undo
        </button>
      </div>
      {versions.length === 0 ? (
        <p className="ardp-history__hint">No versions yet. Each change you keep is listed here.</p>
      ) : (
        <ol className="ardp-history__list">
          {versions.map((version, index) => (
            <VersionRow
              key={`${version.savedAt}-${index}`}
              version={version}
              current={index === currentIndex}
              matchesKept={matchesKept[index]}
              busy={busy}
              onRestore={onRestore}
            />
          ))}
        </ol>
      )}
    </section>
  )
}

type VersionRowProps<TConfig> = {
  version: ListedVersion<TConfig>
  /** The newest version matching the saved settings. */
  current: boolean
  /** Holds the saved settings, so restoring it would change nothing. */
  matchesKept: boolean
  busy: boolean
  onRestore: (version: ListedVersion<TConfig>) => void
}

function VersionRow<TConfig>({ version, current, matchesKept, busy, onRestore }: VersionRowProps<TConfig>) {
  const time = formatSavedAt(version.savedAt)
  const restorable = version.config !== null

  return (
    <li className={current ? 'ardp-history__version ardp-history__version--current' : 'ardp-history__version'}>
      <div className="ardp-history__row">
        <time className="ardp-history__time" dateTime={version.savedAt}>
          {time}
        </time>
        {current && <span className="ardp-history__badge">Current</span>}
        {!matchesKept && restorable && (
          <button
            type="button"
            onClick={() => onRestore(version)}
            disabled={busy}
            aria-label={`Restore the version from ${time}`}
          >
            Restore
          </button>
        )}
      </div>
      <span className="ardp-history__summary">{version.summary}</span>
      {!restorable && (
        <div className="ardp-history__problem">
          This version cannot be restored: its settings are not valid.
          <ul>
            {version.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}
    </li>
  )
}
