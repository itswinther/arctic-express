// Keenable Monitors on the working view (after Approve): typed calls to /api/monitors* and the hook that holds one
// domain's monitor. Contract: `MerchantMonitor`, `MonitorCheck` in shared/contract.ts.
// PARALLAX-QUESTION: move to lib (web/src/lib/api.ts has no monitor helpers yet; this file is the UI's stopgap).
import { useCallback, useEffect, useRef, useState } from 'react'
import type { MerchantMonitor } from '../../../shared/contract'

type MonitorResult = { ok: true; data: MerchantMonitor | null } | { ok: false; message: string }

async function monitorCall(path: string, method: 'GET' | 'POST', body?: unknown): Promise<MonitorResult> {
  let res: Response
  try {
    res = await fetch(path, {
      method,
      headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (e) {
    return { ok: false, message: `The API did not answer (${(e as Error).message})` }
  }
  // GET 404 = this domain is not watched (contract), not an error.
  if (res.status === 404 && method === 'GET') return { ok: true, data: null }
  let json: any
  try {
    json = await res.json()
  } catch {
    json = undefined
  }
  if (!res.ok) {
    if (typeof json?.error === 'string') return { ok: false, message: json.error }
    return { ok: false, message: res.status >= 500 ? 'the server did not answer, try again' : `HTTP ${res.status}` }
  }
  // GET 200 with null = not watched (contract since 13:45; the 404 above stays for older servers).
  if (json === null && method === 'GET') return { ok: true, data: null }
  if (!json || typeof json.domain !== 'string') return { ok: false, message: 'The API returned no monitor' }
  return { ok: true, data: { ...json, checks: json.checks ?? [], findings: json.findings ?? [] } as MerchantMonitor }
}

const d = (domain: string) => `/api/monitors/${encodeURIComponent(domain)}`
export const getMonitor = (domain: string) => monitorCall(d(domain), 'GET')
export const createMonitor = (verificationId: string) => monitorCall('/api/monitors', 'POST', { verificationId })
export const checkMonitor = (domain: string) => monitorCall(`${d(domain)}/check`, 'POST', {})
/** Dev only on the server: a recorded monitor.page.changed event through the webhook handler (stage fallback). */
export const replayMonitor = (domain: string) => monitorCall(`${d(domain)}/replay`, 'POST', {})

export interface MonitorState {
  monitor: MerchantMonitor | null
  /** GET has answered (watched or not). */
  loaded: boolean
  starting: boolean
  checking: boolean
  /** A check (Check now, `M`, or replay) has finished on this page: the line under the facts may say what it found. */
  ran: boolean
  error: string | null
  watch: (verificationId: string) => Promise<void>
  checkNow: () => Promise<void>
  replay: () => Promise<void>
}

/** One domain's monitor. `domain` null = no case on screen (or a run still going): nothing is fetched. */
export function useMonitor(domain: string | null): MonitorState {
  const [monitor, setMonitor] = useState<MerchantMonitor | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [starting, setStarting] = useState(false)
  const [checking, setChecking] = useState(false)
  const [ran, setRan] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const current = useRef(domain)
  current.current = domain
  const busy = useRef(false)

  useEffect(() => {
    setMonitor(null)
    setLoaded(false)
    setRan(false)
    setError(null)
    if (!domain) return
    let alive = true
    getMonitor(domain).then((r) => {
      if (!alive) return
      if (r.ok) setMonitor(r.data)
      setLoaded(true)
    })
    return () => void (alive = false)
  }, [domain])

  const apply = useCallback((forDomain: string, r: MonitorResult) => {
    if (current.current !== forDomain) return
    if (r.ok) {
      if (r.data) setMonitor(r.data)
      setError(null)
    } else setError(r.message)
  }, [])

  const watch = useCallback(
    async (verificationId: string) => {
      const dom = current.current
      if (!dom || busy.current) return
      busy.current = true
      setStarting(true)
      apply(dom, await createMonitor(verificationId))
      setStarting(false)
      busy.current = false
    },
    [apply],
  )

  const run = useCallback(
    async (fn: (domain: string) => Promise<MonitorResult>) => {
      const dom = current.current
      if (!dom || busy.current) return
      busy.current = true
      setChecking(true)
      apply(dom, await fn(dom))
      setRan(true)
      setChecking(false)
      busy.current = false
    },
    [apply],
  )
  const checkNow = useCallback(() => run(checkMonitor), [run])
  const replay = useCallback(() => run(replayMonitor), [run])

  return { monitor, loaded, starting, checking, ran, error, watch, checkNow, replay }
}
