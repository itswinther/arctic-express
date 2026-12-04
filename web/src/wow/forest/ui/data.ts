// INTERACTION lane stub: replaced by the interaction worker (GET /api/forest, /api/watchlist, SSE).
import type { ForestData } from '../types'
import { alertsFixture, forestFixture } from '../fixture'

export function useForestData(): ForestData {
  return { forest: forestFixture, alerts: alertsFixture, source: 'fixture', live: false }
}
