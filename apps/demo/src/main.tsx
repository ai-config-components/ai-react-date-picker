import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import App from './App.tsx'
import { CHAT_ENDPOINT } from './constants/demo-data'
import { IS_SITE } from './constants/site'
import { installScriptedChat } from './utils/scripted-chat'

// The public site has no server: its chat answers the scripted examples in the browser.
if (IS_SITE) installScriptedChat(CHAT_ENDPOINT)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App site={IS_SITE} />
  </StrictMode>,
)
