// Self-check: npx tsx web/src/screens/safenext.test.ts — the sign-in "next" return path never leaves tervas.app
// (security review 2026-12-04: "/\evil.com" and "/..//evil.com" both became "//evil.com", an open redirect).
import assert from 'node:assert/strict'
import { safeNext } from './session'

const O = 'https://tervas.app'
const BS = String.fromCharCode(92)
const cases: [string | null, string | null][] = [
  ['/sweep', '/sweep'],
  ['/pricing?x=1#a', '/pricing?x=1#a'],
  ['/cases/v_shumbazs.com_202612031019', '/cases/v_shumbazs.com_202612031019'],
  [`/${BS}evil.com`, null],
  [`/${BS}${BS}evil.com`, null],
  ['//evil.com', null],
  ['/..//evil.com', null],
  ['/x/..//evil.com', null],
  ['/\tevil', null],
  ['/\nx', null],
  ['https://evil.com', null],
  ['javascript:alert(1)', null],
  ['/signin?next=/x', null],
  [null, null],
  ['/' + 'a'.repeat(600), null],
]
for (const [inp, want] of cases) assert.equal(safeNext(inp, O), want, JSON.stringify(inp))
console.log(`PASS safeNext (${cases.length})`)
