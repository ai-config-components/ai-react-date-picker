import { describeIssue } from '../../validation/validation-types'
import type { ConfigChatResult } from '../services/config-chat-client'

type ChatError = Extract<ConfigChatResult, { kind: 'error' }>

/** What the admin reads for a failed request: a headline plus optional detail lines. */
export type ChatErrorText = {
  message: string
  details: string[]
}

/**
 * Fixed wording per failure, so the message makes sense whatever backend
 * answered, and one line per error. For a 400 the server's `detail` is the
 * message (it says what was wrong with the request). A failure with fixed
 * wording leaves the server's `detail` out, since it says the same again; only
 * an unexpected status shows it underneath.
 */
export function chatErrorMessage(error: ChatError): ChatErrorText {
  const issueLines = (error.issues ?? []).map(describeIssue)

  if (error.reason === 'bad-request') {
    return { message: error.detail ?? 'The server did not accept the request.', details: issueLines }
  }

  const fixed = FIXED_MESSAGES[error.reason]
  if (fixed) return { message: fixed, details: issueLines }

  const message = `Something went wrong (HTTP ${error.status}). Try again.`
  return { message, details: error.detail ? [error.detail, ...issueLines] : issueLines }
}

const FIXED_MESSAGES: Partial<Record<ChatError['reason'], string>> = {
  'sign-in': 'Sign in to change this picker.',
  forbidden: 'You are not allowed to change this picker.',
  rejected: 'Could not make that change. Try rephrasing your request.',
  // A 502 also covers a missing or wrong API key, which waiting will not fix.
  unavailable: 'The assistant could not be reached. If this keeps happening, ask whoever looks after this site to check its setup.',
  timeout: 'The assistant took too long to answer. Try again.',
  network: 'Could not reach the server. Check your connection and try again.',
  unreadable: 'The server sent an answer this picker cannot read.',
}
