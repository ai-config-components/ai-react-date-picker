import { REPO_URL } from '../constants/demo-data'
import './getting-started-page.css'

const PACKAGE_README = `${REPO_URL}/tree/main/packages/ai-react-date-picker#readme`
const SERVER_README = `${REPO_URL}/tree/main/server#readme`

const RENDER_MODE = `import { AiReactDatePicker } from 'ai-react-date-picker'
import 'ai-react-date-picker/style.css'

<AiReactDatePicker id="booking-date" mode="render" config={configFromDb} />`

const CONFIG_MODE = `<AiReactDatePicker
  id="booking-date"
  mode="config"
  config={configFromDb}
  versions={versionsFromDb}
  endpoint="/api/ai-config"
  onSave={async (config, newVersions) => {
    // Keep waits for this; if it fails, nothing is kept.
    await saveToDb('booking-date', config, newVersions)
  }}
/>`

/** Install and first use, with links to the full guides. */
export function GettingStartedPage() {
  return (
    <article className="getting-started-page demo-card">
      <section aria-labelledby="gs-what">
        <h2 id="gs-what">What it is</h2>
        <p>
          A react-datepicker whose settings are a JSON config. An admin changes them by asking a chat, for example
          &ldquo;only the next 30 days&rdquo;. The AI only writes the config, which is checked against a schema before
          it is shown. Your app stores the config and shows the picker with it.
        </p>
      </section>

      <section aria-labelledby="gs-install">
        <h2 id="gs-install">Install</h2>
        <pre className="demo-code">
          <code>npm install ai-react-date-picker</code>
        </pre>
      </section>

      <section aria-labelledby="gs-render">
        <h2 id="gs-render">Render mode: for your users</h2>
        <p>The picker with its saved config. No chat and no AI call.</p>
        <pre className="demo-code">
          <code>{RENDER_MODE}</code>
        </pre>
      </section>

      <section aria-labelledby="gs-config">
        <h2 id="gs-config">Config mode: for your admins</h2>
        <p>
          Adds the chat. Each answer is previewed; Keep saves it through <code>onSave</code>, with its version history.
          Put this page behind your login.
        </p>
        <pre className="demo-code">
          <code>{CONFIG_MODE}</code>
        </pre>
      </section>

      <section aria-labelledby="gs-server">
        <h2 id="gs-server">Connect a server</h2>
        <p>
          Config mode posts each request to your <code>endpoint</code>. The server holds your AI provider&rsquo;s key and
          checks who may change settings; the browser never sees the key. Add the endpoint to an ASP.NET Core app with
          the server package, or run it as a container next to any other backend.
        </p>
      </section>

      <p>
        Read more: <a href={PACKAGE_README}>the package guide</a> and <a href={SERVER_README}>the server guide</a>.
      </p>
    </article>
  )
}
