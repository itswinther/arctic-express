// Dev CLI for Keenable Monitors (tests and stage prep). Shares data/runtime/monitors.json with the API.
//   npx tsx server/monitors-cli.ts list                         local monitors + every monitor on the org
//   npx tsx server/monitors-cli.ts watch-test <domain> <url>    a test monitor (sensitivity any) on any page
//   npx tsx server/monitors-cli.ts unwatch <domain>             delete at Keenable and locally
//   npx tsx server/monitors-cli.ts delete-remote <mon_id>       delete a monitor at Keenable only
//   npx tsx server/monitors-cli.ts trigger-raw <domain>         trigger at Keenable without applying (webhook test)
//   npx tsx server/monitors-cli.ts tunnel-check                 the tunnel reaches the webhook route and nothing else
//   npx tsx server/monitors-cli.ts webhook-test [n] [--keep]    live: n signed webhooks through the tunnel, latency each
// PUBLIC_WEBHOOK_BASE (env or .env) gives new monitors a webhook. Secrets are never printed.
import * as keenable from './clients/keenable.ts'
import { loadEnv } from './env.ts'
import { sleep } from './clients/ratelimit.ts'
import { getMonitor, listWatched, publicWebhookBase, unwatch, watch } from './monitors.ts'

loadEnv()
const [cmd, a, b] = process.argv.slice(2)

if (cmd === 'list') {
  for (const m of listWatched()) console.log(`local   ${m.domain.padEnd(28)} ${m.monitorId} webhook=${m.webhook} checks=${m.checks.length} findings=${m.findings.length} since ${m.since}`)
  for (const m of await keenable.listMonitors()) console.log(`keenable ${m.id} ${m.name} ${m.status} ${m.page?.url ?? ''} webhook=${m.webhook?.url ?? 'none'}`)
} else if (cmd === 'watch-test' && a && b) {
  const m = await watch({ domain: a, url: b, verificationId: `test:${a}`, flagBase: 0, sensitivity: 'any', watchFor: 'any visible text', test: true })
  console.log(JSON.stringify(m))
} else if (cmd === 'unwatch' && a) {
  await unwatch(a)
  console.log(`unwatched ${a}`)
} else if (cmd === 'delete-remote' && a) {
  await keenable.deleteMonitor(a)
  console.log(`deleted ${a}`)
} else if (cmd === 'trigger-raw' && a) {
  const m = getMonitor(a)
  if (!m) throw new Error('not watched')
  const r = await keenable.triggerMonitor(m.monitorId)
  console.log(JSON.stringify({ run: r.id, triggeredAt: new Date().toISOString() }))
} else if (cmd === 'tunnel-check') {
  const base = publicWebhookBase()
  if (!base) throw new Error('set PUBLIC_WEBHOOK_BASE=https://<name>.trycloudflare.com (env or .env)')
  const hook = await fetch(`${base}/api/webhooks/keenable`, { method: 'POST', body: '{"data":{"monitor_id":"mon_none"}}', headers: { 'content-type': 'application/json' } })
  const other = await fetch(`${base}/api/cases`)
  const okHook = hook.status === 401
  const okOther = other.status === 403
  console.log(`${okHook ? 'ok  ' : 'FAIL'} POST ${base}/api/webhooks/keenable -> ${hook.status} (expect 401: reached the handler, refused unsigned)`)
  console.log(`${okOther ? 'ok  ' : 'FAIL'} GET  ${base}/api/cases -> ${other.status} (expect 403: tunnel guard)`)
  process.exit(okHook && okOther ? 0 : 1)
} else if (cmd === 'webhook-test') {
  // A page whose text changes on every load, watched with a webhook; each trigger must come back as a signed
  // monitor.page.changed applied by the API (via 'webhook'). Latency = trigger sent -> finding stored.
  if (!publicWebhookBase()) throw new Error('set PUBLIC_WEBHOOK_BASE first (see tunnel-check)')
  const n = Number(a ?? 3) || 3
  const domain = 'webhook-test.random.org'
  const url = 'https://www.random.org/integers/?num=5&min=1&max=100&col=5&base=10&format=html&rnd=new'
  const m0 = await watch({ domain, url, verificationId: `test:${domain}`, flagBase: 0, sensitivity: 'any', watchFor: 'any visible text', test: true })
  if (!m0.webhook) throw new Error('monitor has no webhook')
  for (let i = 0; i < 60 && !(await keenable.listMonitorRuns(m0.monitorId)).some((r) => r.status === 'completed'); i++) await sleep(1000)
  let ok = 0
  for (let i = 1; i <= n; i++) {
    const before = getMonitor(domain)!.checks.filter((c) => c.via === 'webhook').length
    const t0 = Date.now()
    let run
    for (;;) {
      try {
        run = await keenable.triggerMonitor(m0.monitorId)
        break
      } catch (e) {
        if (!(e instanceof keenable.KeenableError && e.status === 409) || Date.now() - t0 > 30_000) throw e
        await sleep(1000)
      }
    }
    let got = false
    while (Date.now() - t0 < 90_000) {
      await sleep(250)
      const m = getMonitor(domain)!
      if (m.checks.filter((c) => c.via === 'webhook').length > before) {
        got = true
        const f = m.findings.at(-1)
        console.log(`webhook ${i}/${n}: received and applied ${((Date.now() - t0) / 1000).toFixed(1)} s after trigger (run ${run.id}); finding ${f?.id} ${f?.severity}`)
        break
      }
    }
    if (got) ok++
    else console.log(`webhook ${i}/${n}: NOT received within 90 s (run ${run.id}; check the tunnel and the API log)`)
    await sleep(3000)
  }
  console.log(`${ok}/${n} webhooks received`)
  if (b !== '--keep' && a !== '--keep') await unwatch(domain)
  process.exit(ok === n ? 0 : 1)
} else {
  console.log('usage: list | watch-test <domain> <url> | unwatch <domain> | delete-remote <mon_id> | trigger-raw <domain> | tunnel-check | webhook-test [n] [--keep]')
  process.exit(1)
}
