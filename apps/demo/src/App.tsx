import { useState } from 'react'
import { datePickerAdapter } from '@package-src/adapters/react-datepicker/datepicker-adapter'
import './styles/app.css'
import { REPO_URL } from './constants/demo-data'
import { SCRIPTED_EXAMPLES } from './constants/scripted-examples'
import { ConfigModePage } from './pages/config-mode-page'
import { GettingStartedPage } from './pages/getting-started-page'
import { WorkbenchPage } from './pages/workbench-page'

type View = 'chat' | 'json' | 'start'

type AppProps = {
  /** The public site build: the chat is scripted, with its examples offered under the request box. */
  site?: boolean
}

const SCRIPTED_REQUESTS = SCRIPTED_EXAMPLES.map((example) => example.request)

export default function App({ site = false }: AppProps) {
  const [view, setView] = useState<View>('chat')

  return (
    <div className="app">
      <header className="app__header">
        <div className="app__header-inner">
          <div className="app__brand">
            <svg className="app__logo" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="5" y="6.5" width="14" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="M5 10.5h14M9 4.5v3M15 4.5v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <h1>AI React Date Picker</h1>
          </div>
          {site ? (
            <p>
              A date picker an admin sets up by asking a chat. Try a request, preview it, then keep or discard it. The
              JSON workbench edits the config by hand. <a href={REPO_URL}>Code and guides on GitHub</a>.
            </p>
          ) : (
            <p>
              Config mode: ask the chat for a change, preview it, then keep or discard it. Needs the sample host on port
              5180. The JSON workbench edits the config by hand.
            </p>
          )}
          <nav className="app__views" aria-label="Views">
            <button type="button" aria-pressed={view === 'chat'} onClick={() => setView('chat')}>
              Config mode (chat)
            </button>
            <button type="button" aria-pressed={view === 'json'} onClick={() => setView('json')}>
              JSON workbench
            </button>
            <button type="button" aria-pressed={view === 'start'} onClick={() => setView('start')}>
              Getting started
            </button>
          </nav>
        </div>
      </header>
      <main className="app__content">
        {view === 'chat' && site && (
          <p className="app__notice" role="note">
            <strong>This chat is scripted.</strong> There is no AI model behind this page: it answers only the example
            requests under the request box, with prepared answers. The preview, Keep, Discard and the version history
            are real. To ask anything, <a href={`${REPO_URL}#readme`}>run it with your own server</a>.
          </p>
        )}
        {view === 'chat' && <ConfigModePage suggestions={site ? SCRIPTED_REQUESTS : undefined} />}
        {view === 'json' && <WorkbenchPage adapter={datePickerAdapter} />}
        {view === 'start' && <GettingStartedPage />}
      </main>
    </div>
  )
}
