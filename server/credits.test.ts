// Self-check: npx tsx server/credits.test.ts
// Charge at the start, idempotent on the run id; refund on error, idempotent; block at 0 (local-demo too, not local-eval);
// parallel reservations with 1 credit left start exactly one run. Runs in a temp dir with a fake CREEM: touches no real ledger.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'credits-test-'))
process.chdir(dir) // credits.ts keeps its ledger under <cwd>/data/runtime
process.env.NODE_ENV = 'test'
process.env.CREEM_API_BASE = 'http://creem.fake'
process.env.CREEM_API_KEY = 'fake'

// Fake CREEM customer-credits API: one account, balance, idempotent debit/credit.
let creemBalance = 1
const seenKeys = new Set<string>()
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input)
  const json = (d: unknown) => new Response(JSON.stringify(d), { status: 200 })
  await new Promise((r) => setTimeout(r, 5)) // real latency, so unserialized check-then-debit would interleave
  if (url.includes('/accounts?customer_id=')) return json({ items: [{ id: 'acc_1', name: 'verifications', customer_id: 'cust_1' }] })
  if (url.endsWith('/balance')) return json({ balance: String(creemBalance) })
  const m = url.match(/\/(debit|credit)$/)
  if (m) {
    const body = JSON.parse(String(init?.body))
    if (!seenKeys.has(body.idempotency_key)) {
      seenKeys.add(body.idempotency_key)
      creemBalance += (m[1] === 'debit' ? -1 : 1) * Number(body.amount)
    }
    return json({ id: `tx_${body.idempotency_key}` })
  }
  return new Response('{}', { status: 404 })
}) as typeof fetch

const { CREDIT_PACK } = await import('../shared/contract.ts')
const N = CREDIT_PACK.credits // starting allowance of a local customer = one pack
const { reserveVerification, refundVerification, getBalance, resetLocalCredits, InsufficientCreditsError, runIdUsed, requestCustomerAllowed } = await import('./credits.ts')
const bal = async (id: string) => (await getBalance(id)).balance
const settle = (ps: Promise<unknown>[]) => Promise.allSettled(ps)

try {
  // local-demo: N -> N-1 at the start, idempotent on the run id
  assert.equal(await bal('local-demo'), N)
  const c1 = await reserveVerification('run_a', 1, 'local-demo')
  assert.equal(c1.balance, N - 1)
  assert.match(c1.message, new RegExp(`${N} → ${N - 1}`))
  await reserveVerification('run_a', 1, 'local-demo')
  assert.equal(await bal('local-demo'), N - 1, 'second reserve on the same run id does not charge again')
  assert.ok(runIdUsed('run_a'))
  console.log(`ok  charge at start: ${c1.message}`)

  // refund on error, idempotent; refund of an uncharged run is null
  const r1 = await refundVerification('run_a', 'local-demo')
  await refundVerification('run_a', 'local-demo')
  assert.equal(await bal('local-demo'), N, 'refund gives back exactly one credit')
  assert.equal(await refundVerification('never_charged', 'local-demo'), null)
  console.log(`ok  refund idempotent: ${r1?.message}`)

  // parallel reservations with 1 credit left: exactly one passes
  for (let i = 0; i < N - 1; i++) await reserveVerification(`spend_${i}`, 1, 'local-demo')
  assert.equal(await bal('local-demo'), 1)
  const par = await settle(Array.from({ length: 5 }, (_, i) => reserveVerification(`par_${i}`, 1, 'local-demo')))
  assert.equal(par.filter((p) => p.status === 'fulfilled').length, 1, 'one of five parallel reserves wins')
  assert.ok(par.every((p) => p.status === 'fulfilled' || (p.reason instanceof InsufficientCreditsError && p.reason.balance === 0)))
  assert.equal(await bal('local-demo'), 0)
  await assert.rejects(reserveVerification('run_z', 1, 'local-demo'), InsufficientCreditsError, 'local-demo is blocked at 0')
  console.log('ok  local-demo: 5 parallel reserves at balance 1 -> 1 run, 4 insufficient; blocked at 0')

  // reset puts the demo back to N
  assert.equal(resetLocalCredits('local-demo').balance, N)
  console.log(`ok  reset -> ${N}`)

  // Without the explicit opt-in, local-eval is blocked like anyone else, and HTTP may not name it
  delete process.env.ALLOW_EVAL_OVERDRAFT
  assert.equal(requestCustomerAllowed('local-eval'), false)
  assert.equal(requestCustomerAllowed('local-x'), false)
  assert.equal(requestCustomerAllowed('local-demo'), true)
  for (let i = 0; i < N; i++) await reserveVerification(`noflag_${i}`, 1, 'local-eval')
  await assert.rejects(reserveVerification(`noflag_${N}`, 1, 'local-eval'), InsufficientCreditsError)
  resetLocalCredits('local-eval')
  console.log('ok  local-eval without ALLOW_EVAL_OVERDRAFT: blocked at 0, not nameable over HTTP')
  // With ALLOW_EVAL_OVERDRAFT=1 (dev .env) local-eval is never blocked (debits still recorded)
  process.env.ALLOW_EVAL_OVERDRAFT = '1'
  assert.equal(requestCustomerAllowed('local-eval'), true)
  for (let i = 0; i < N + 2; i++) await reserveVerification(`eval_${i}`, 1, 'local-eval')
  assert.equal(await bal('local-eval'), -2)
  console.log(`ok  local-eval: ${N + 2} runs on a ${N} allowance, never blocked (balance -2)`)

  // CREEM customer: parallel reserves at balance 1 -> one debit; refund via a credit, idempotent
  const cp = await settle(Array.from({ length: 4 }, (_, i) => reserveVerification(`creem_${i}`, 1, 'cust_1')))
  const won = cp.findIndex((p) => p.status === 'fulfilled')
  assert.equal(cp.filter((p) => p.status === 'fulfilled').length, 1, 'one CREEM reserve wins')
  assert.equal(creemBalance, 0)
  await refundVerification(`creem_${won}`, 'cust_1')
  await refundVerification(`creem_${won}`, 'cust_1')
  assert.equal(creemBalance, 1, 'CREEM refund credited once')
  console.log('ok  CREEM: 4 parallel reserves at balance 1 -> 1 debit; refund credited once')

  console.log('PASS credits')
} finally {
  process.chdir(tmpdir())
  rmSync(dir, { recursive: true, force: true })
}
