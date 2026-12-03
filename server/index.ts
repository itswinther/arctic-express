// API entry. The Core lane owns server/**; this is the lead's stub so every lane can start.
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Verification } from '../shared/contract.ts'

const app = new Hono()
const casesDir = join(process.cwd(), 'data', 'cases')

function loadCases(): Verification[] {
  if (!existsSync(casesDir)) return []
  return readdirSync(casesDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(casesDir, f), 'utf8')) as Verification)
}

app.get('/api/health', (c) => c.json({ ok: true, historySource: 'search-fallback' }))
app.get('/api/cases', (c) => c.json(loadCases()))
app.get('/api/cases/:id', (c) => {
  const v = loadCases().find((x) => x.id === c.req.param('id'))
  return v ? c.json(v) : c.json({ error: 'not found' }, 404)
})

const port = Number(process.env.PORT ?? 8787)
serve({ fetch: app.fetch, port }, () => console.log(`api on http://localhost:${port}`))
