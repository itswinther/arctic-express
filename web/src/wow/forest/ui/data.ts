// INTERACTION lane: the forest's data. Cold-opens on the committed fixture, then swaps in GET /api/forest and
// GET /api/watchlist when they answer 200 with the right shape; any failure keeps the fixture, silently.
// Once /api/watchlist answers, the SSE stream /api/watchlist/events adds each new alert and grows its scar live.
// ?livetest injects one fake alert after 4 s through the same path, so the rail and the world animate without a server.
import { useEffect, useRef, useState } from 'react'
import type { Forest, MerchantMonitor, WatchAlert } from '../../../../../shared/contract'
import { alertsFixture, forestFixture } from '../fixture'
import { useForest } from '../store'
import type { ForestData } from '../types'

const SEVERITIES = ['high', 'medium', 'low']

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

export function isAlert(v: unknown): v is WatchAlert {
  return (
    isObj(v) &&
    typeof v.id === 'string' &&
    typeof v.domain === 'string' &&
    typeof v.at === 'string' &&
    typeof v.dueBy === 'string' &&
    typeof v.title === 'string' &&
    SEVERITIES.includes(v.severity as string) &&
    (v.status === 'open' || v.status === 'reviewed')
  )
}

function isForest(v: unknown): v is Forest {
  return (
    isObj(v) &&
    Array.isArray(v.trees) &&
    v.trees.length > 0 &&
    v.trees.every((t) => isObj(t) && typeof t.domain === 'string' && typeof t.group === 'string' && Array.isArray(t.rings))
  )
}

function isWatchlist(v: unknown): v is { merchants: MerchantMonitor[]; alerts: WatchAlert[] } {
  return isObj(v) && Array.isArray(v.merchants) && Array.isArray(v.alerts) && v.alerts.every(isAlert)
}

/** GET as JSON; null on any non-200, network failure or bad JSON (never throws, never logs). */
async function getJson(url: string, signal: AbortSignal): Promise<unknown> {
  try {
    const r = await fetch(url, { headers: { accept: 'application/json' }, signal })
    if (!r.ok) return null
    return await r.json()
  } catch {
    return null
  }
}

/** Set while the hook is mounted: lets the HUD move a tree to Watching after POST /api/monitors answered 200. */
let watchSink: ((domain: string, since: string) => void) | null = null

/** Move a tree to the Watching row locally (monitor.since = since) and make sure the alert stream is open. */
export function markWatched(domain: string, since = new Date().toISOString()) {
  watchSink?.(domain, since)
}

/** Upsert by id, newest first. */
function upsert(list: WatchAlert[], a: WatchAlert): WatchAlert[] {
  const rest = list.filter((x) => x.id !== a.id)
  return [a, ...rest]
}

export function useForestData(): ForestData {
  const [data, setData] = useState<ForestData>(() => ({
    forest: forestFixture,
    alerts: alertsFixture,
    source: 'fixture',
    live: false,
  }))
  const forestRef = useRef(data.forest)
  forestRef.current = data.forest

  useEffect(() => {
    const ctl = new AbortController()
    let alive = true
    let es: EventSource | null = null
    let retryTimer = 0
    let testTimer = 0
    let tries = 0

    const receive = (a: WatchAlert) => {
      if (!alive) return
      setData((d) => ({ ...d, alerts: upsert(d.alerts, a) }))
      if (a.status === 'open')
        useForest.getState().addLiveScar({ alertId: a.id, domain: a.domain, at: a.at, severity: a.severity, arrivedAt: performance.now() })
    }

    const onEvent = (e: MessageEvent) => {
      let v: unknown
      try {
        v = JSON.parse(e.data)
      } catch {
        return
      }
      if (isAlert(v)) receive(v)
    }

    const connect = () => {
      if (!alive || typeof EventSource === 'undefined') return
      es = new EventSource('/api/watchlist/events')
      es.onopen = () => {
        tries = 0
        if (alive) setData((d) => (d.live ? d : { ...d, live: true }))
      }
      es.onmessage = onEvent
      es.addEventListener('alert', onEvent as EventListener)
      es.onerror = () => {
        if (!alive) return
        setData((d) => (d.live ? { ...d, live: false } : d))
        // The browser retries a dropped stream by itself; if it gave up (CLOSED), retry politely with backoff.
        if (es && es.readyState === EventSource.CLOSED) {
          es.close()
          es = null
          if (tries < 8) retryTimer = window.setTimeout(connect, Math.min(60_000, 3000 * 2 ** tries++))
        }
      }
    }

    watchSink = (domain, since) => {
      if (!alive) return
      setData((d) => ({
        ...d,
        forest: {
          ...d.forest,
          trees: d.forest.trees.map((t) => (t.domain === domain ? { ...t, group: 'watching', monitor: { since, openAlerts: 0 } } : t)),
        },
      }))
      if (!es) connect()
    }

    getJson('/api/forest', ctl.signal).then((f) => {
      if (alive && isForest(f)) setData((d) => ({ ...d, forest: f, source: 'api' }))
    })
    getJson('/api/watchlist', ctl.signal).then((w) => {
      if (!alive || !isWatchlist(w)) return
      // Keep any alert that already arrived live and is not in the list yet.
      setData((d) => ({ ...d, alerts: [...w.alerts, ...d.alerts.filter((a) => a.id.startsWith('al_livetest') && !w.alerts.some((x) => x.id === a.id))] }))
      connect()
    })

    if (new URLSearchParams(location.search).has('livetest')) {
      testTimer = window.setTimeout(() => {
        const tree = forestRef.current.trees.find((t) => t.group === 'watching')
        // Simulates a connected stream so the LIVE line can be seen without the server.
        setData((d) => (d.live ? d : { ...d, live: true }))
        if (!tree) return
        const now = new Date()
        receive({
          id: `al_livetest_${now.getTime()}`,
          domain: tree.domain,
          verificationId: tree.verificationId,
          at: now.toISOString(),
          dueBy: new Date(now.getTime() + 72 * 3600_000).toISOString(),
          kind: 'site_changed',
          severity: 'high',
          title: 'Site changed after approval',
          summary: 'Test alert (?livetest)',
          status: 'open',
          sources: [{ url: `https://${tree.domain}/`, capturedAt: now.toISOString() }],
        })
      }, 4000)
    }

    return () => {
      alive = false
      ctl.abort()
      clearTimeout(retryTimer)
      clearTimeout(testTimer)
      es?.close()
      watchSink = null
    }
  }, [])

  return data
}
