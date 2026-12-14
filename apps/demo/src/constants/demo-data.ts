export const PICKER_ID = 'demo-date'

// Local storage stands in for the customer's database: the package never stores configs itself.
export const CONFIG_KEY = `ardp-demo:config:${PICKER_ID}`
export const VERSIONS_KEY = `ardp-demo:versions:${PICKER_ID}`

/** The chat contract route: the sample host in development, the scripted chat on the public site. */
export const CHAT_ENDPOINT = '/api/ai-config'

/** Where the code and the setup guides live, linked from the public site. */
export const REPO_URL = 'https://github.com/ai-config-components/ai-react-date-picker'

/** How long the demo's save takes, as a request to a server would, so Keep's "Saving…" can be seen. */
export const SAVE_DELAY_MS = 400
