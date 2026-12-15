# Demo app

The development app for the [`ai-react-date-picker`](../../packages/ai-react-date-picker/README.md) package. It is where you try the picker by hand and see a change working. It is never published.

## What it shows

- **Config mode** (the start page): type a request such as "show two months" in the chat, check the preview, then Keep or Discard. The saved config, as `onSave` received it, is shown beside the picker. Kept configs and their version history are stored in the browser's local storage, standing in for a customer's database. "Reset demo storage" clears them.
- **JSON workbench**: edit the config by hand on the left. When it matches the schema, the picker on the right updates as you type; otherwise every problem is listed under the editor and the picker keeps the last valid config. The "Settings reference" panel lists every setting with its description.

## The public site

The demo is also built as the public demo and docs site on GitHub Pages. The site build differs in three ways:

- **The chat is scripted.** There is no server and no key: `src/utils/scripted-chat.ts` answers the chat endpoint in the browser from the examples in `src/constants/scripted-examples.ts`, offered as suggestions under the request box. Anything else gets a "not supported" reply that lists the examples. A notice says so. The tests check that every example, alone or after another, gives a valid config.
- **A base path**, `/ai-react-date-picker/`, because Pages serves the site under the repository's name.
- **Site wording** in the header. The Getting started view is in every build.

```bash
npm run build:site                  # builds apps/demo/dist-site/
npm run preview:site -w apps/demo   # http://localhost:4173/ai-react-date-picker/
```

`.github/workflows/pages.yml` builds and deploys it on every push to `main`.

Google finds the site through the description and canonical address in `index.html` and through `public/sitemap.xml`. Keep `public/googlebda94f43431e3cb3.html`: it proves ownership to Google Search Console, and removing it ends that access.

## Run it

Requires Node.js 24 or later. At the repository root:

```bash
npm install
npm run dev                  # http://localhost:5173
npm test -w apps/demo        # the demo's own tests
```

The JSON workbench needs nothing else. Config mode sends its chat requests to the sample host, so start that too (see [the server README](../../server/README.md#run-the-sample-host)).

## How it connects

- **To the package:** the demo runs on the package's source, not its build, so there is no build step and edits to the package reload at once. `vite.config.ts` and `tsconfig.app.json` map `ai-react-date-picker` to the package's public entry (`src/index.ts`), as a customer imports it. `@package-src/*` reaches the few internals the workbench needs. Keep the two files' mappings in step.
- **To the server:** Vite forwards `/api` to `http://localhost:5180`, the sample host in `server/samples/SampleHost`.

## Where things are

`src/pages/` has the three views, `src/components/` the workbench's editor and settings reference, and `utils/`, `constants/` and `styles/` hold what their names say. Tests are in `tests/`.
