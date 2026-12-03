// Untrusted text (fetched pages, search results, facts the model extracted from them) goes into model prompts
// only inside a delimiter block. A site must not be able to close or open that block itself, so every
// delimiter tag is stripped from the text before it is wrapped.

export type Delimiter = 'site_content' | 'case_data'

/** Any opening or closing delimiter tag, case-insensitive, with whitespace or attributes inside the brackets. */
const DELIMITER_TAG = /<\s*\/?\s*(?:site_content|case_data)\b[^<>]*>/gi

/** Remove every delimiter tag. Repeats until stable, so "</site_</site_content>content>" cannot reassemble one. */
export function sanitizeUntrusted(s: string): string {
  let prev: string
  let cur = s
  do {
    prev = cur
    cur = cur.replace(DELIMITER_TAG, '')
  } while (cur !== prev)
  return cur
}

/** Wrap untrusted text in exactly one delimiter block. */
export function delimit(tag: Delimiter, body: string): string {
  return `<${tag}>\n${sanitizeUntrusted(body)}\n</${tag}>`
}
