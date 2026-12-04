// The interface between the two forest lanes (lead-owned; change only through the lead).
//   WORLD       web/src/wow/forest/world/**  draws the trees, camera and live scars inside <ForestWorld/>.
//   INTERACTION web/src/wow/forest/ui/**     loads the data, draws the DOM HUD, alert rail, LIVE line, phone path.
// They meet only through these props and the zustand store in ./store.ts. Neither imports the other's folder.
import type * as THREE from 'three'
import type { Forest, ForestTree, Severity, TreeGroup, WatchAlert } from '../../../../shared/contract'

export type Quality = 'high' | 'low'

/** What the page has to draw; produced by INTERACTION's useForestData(). */
export interface ForestData {
  forest: Forest
  alerts: WatchAlert[]
  /** 'api' once GET /api/forest answered, 'fixture' until then (and on any failure: the forest always cold-opens). */
  source: 'api' | 'fixture'
  /** True while the SSE stream /api/watchlist/events is connected. */
  live: boolean
}

/** A scar that arrived live (SSE alert, or a running check): WORLD grows it on the tree as a new glowing ring. */
export interface LiveScar {
  alertId: string
  domain: string
  at: string
  severity: Severity
  /** performance.now() when it arrived; WORLD animates from here. */
  arrivedAt: number
}

/** WORLD's output: where each tree stands (so INTERACTION can place DOM labels and fly-to targets agree). */
export interface TreePlacement {
  domain: string
  group: TreeGroup
  position: [number, number, number]
  height: number
  radius: number
}

/** Props of world/ForestWorld.tsx (default export). It owns the <Canvas>, lights, camera rig, LOD, picking. */
export interface ForestWorldProps {
  trees: ForestTree[]
  quality: Quality
  reducedMotion: boolean
  /** Called once with the renderer + scene (the page sets window.__wow under ?gate). */
  onReady?: (ctx: { renderer: THREE.WebGLRenderer; scene: THREE.Scene }) => void
}

/** Props of ui/ForestHud.tsx (default export). DOM only, absolutely positioned over the canvas. */
export interface ForestHudProps {
  data: ForestData
  quality: Quality
  reducedMotion: boolean
}

/** Groups front to back: watched merchants in front, then the open cases, then the evaluated firms. */
export const GROUP_ORDER: TreeGroup[] = ['watching', 'case', 'young_licensed', 'licensed', 'warned']

/**
 * Camera hand-over from the forest to the tree view (/wow?case=…&from=forest), so the move is one continuous shot.
 * WORLD writes it to sessionStorage[HANDOVER_KEY] at the end of the dissolve; /wow reads it once on arrival, starts its
 * camera at exactly this pose (relative to its own tree) and carries the motion on. Angles in radians, three.js Spherical
 * convention around the tree's trunk axis; heightFrac = the tree's full height / the viewport height it filled.
 */
export const HANDOVER_KEY = 'tervas.forest.handover'
export interface Handover {
  verificationId: string
  azimuth: number
  polar: number
  /** Look-at point height as a fraction of the tree height (0 = base, 1 = top). */
  focusY: number
  heightFrac: number
  /** Camera angular velocity at hand-over (rad/s) so /wow continues the motion instead of starting from rest. */
  azimuthVel: number
  /** Date.now() when written; /wow ignores a record older than 10 s. */
  at: number
}
