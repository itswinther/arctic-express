// CLI: npx tsx server/cli.ts verify <domain> [--save] [--label legitimate|regulator_warning] [--customer <id>]
// Prints AgentEvents line by line; --save writes data/cases/<id>.json (a frozen real run).
// Charges `local-eval` by default (never blocked in dev), so CLI runs never touch the demo customer's balance.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Verification } from '../shared/contract.ts'
import { EVAL_CUSTOMER_ID } from './credits.ts'
import { loadEnv } from './env.ts'
import { verify } from './pipeline.ts'

loadEnv()

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : undefined
}

async function main(): Promise<number> {
  const [cmd, domain] = process.argv.slice(2)
  if (cmd !== 'verify' || !domain) {
    console.error('usage: npx tsx server/cli.ts verify <domain> [--save] [--label legitimate|regulator_warning] [--customer <id>]')
    return 2
  }
  const label = arg('label') as Verification['label'] | undefined
  if (label && label !== 'legitimate' && label !== 'regulator_warning') {
    console.error(`unknown label ${label}`)
    return 2
  }
  const gen = verify(domain, { label, customerId: arg('customer') ?? EVAL_CUSTOMER_ID })
  let result: Verification
  for (;;) {
    const r = await gen.next()
    if (r.done) {
      result = r.value
      break
    }
    const e = r.value
    const extra = e.flag ? `  [${e.flag.id}]` : ''
    console.log(`${String(e.seq).padStart(3)} ${e.at.slice(11, 19)} ${e.step.padEnd(13)} ${e.message}${extra}`)
  }
  if (process.argv.includes('--save')) {
    const dir = join(process.cwd(), 'data', 'cases')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, `${result.id}.json`)
    writeFileSync(file, JSON.stringify(result, null, 2) + '\n')
    console.log(`saved ${file}`)
  }
  return result.status === 'done' ? 0 : 1
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(e)
    process.exit(1)
  },
)
