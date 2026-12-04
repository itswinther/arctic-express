// The exported component from CONTRACT.md: one company's web history as a tree and its ring cross-section.
// The name CoreSample is fixed by the contract; the visual is a tree core (growth rings). The three.js scene itself
// (CoreSampleScene.tsx) loads lazily, so /wow can show its designed still before three.js has downloaded.
import { Suspense, lazy } from 'react'
import type * as THREE from 'three'
import type { AgentEvent, Layer, Verification } from '../../../shared/contract'

/** Layers and flags seen so far in a live run, merged into the verification. */
export function applyLiveEvents(v: Verification, events: AgentEvent[]): { verification: Verification; layers: Layer[] } {
  const layers = events.flatMap((e) => (e.layer ? [e.layer] : []))
  const flags = events.flatMap((e) => (e.flag ? [e.flag] : []))
  return { verification: { ...v, layers, flags }, layers }
}

export interface CoreSampleProps {
  verification: Verification
  focusFlagId?: string
  liveEvents?: AgentEvent[]
  onReady?: (ctx: { renderer: THREE.WebGLRenderer; scene: THREE.Scene }) => void
}

const CoreSampleScene = lazy(() => import('./CoreSampleScene'))

export function CoreSample(props: CoreSampleProps) {
  return (
    <Suspense fallback={null}>
      <CoreSampleScene {...props} />
    </Suspense>
  )
}
