/** True in the public site build (`npm run build:site`), where the chat is scripted because there is no server or model behind it. */
export const IS_SITE = import.meta.env.MODE === 'site'
