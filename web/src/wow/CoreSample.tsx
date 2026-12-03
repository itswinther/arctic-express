// The exported component from CONTRACT.md: one company's web history as a tree and its ring cross-section.
// The name CoreSample is fixed by the contract; the visual is a tree core (tree rings), decided by the Wow lane.
import { useMemo } from 'react'
import type * as THREE from 'three'
import type { AgentEvent, Layer, Verification } from '../../../shared/contract'
import { toTreeModel } from './rings'
import { Specimen, specimenLayout } from './Specimen'
import { Stage, pickQuality } from './Stage'
import { useReducedMotion } from './useReducedMotion'

/** Layers and flags seen so far in a live run, merged into the verification. */
export function applyLiveEvents(v: Verification, events: AgentEvent[]): { verification: Verification; layers: Layer[] } {
  const layers = events.flatMap((e) => (e.layer ? [e.layer] : []))
  const flags = events.flatMap((e) => (e.flag ? [e.flag] : []))
  return { verification: { ...v, layers, flags }, layers }
}

export function CoreSample(props: {
  verification: Verification
  focusFlagId?: string
  liveEvents?: AgentEvent[]
  onReady?: (ctx: { renderer: THREE.WebGLRenderer; scene: THREE.Scene }) => void
}) {
  const reducedMotion = useReducedMotion()
  const quality = useMemo(pickQuality, [])
  const model = useMemo(() => {
    if (props.liveEvents) {
      const { verification, layers } = applyLiveEvents(props.verification, props.liveEvents)
      return toTreeModel(verification, layers)
    }
    return toTreeModel(props.verification)
  }, [props.verification, props.liveEvents])
  const layout = useMemo(() => specimenLayout(model), [model])
  return (
    <Stage focus={layout.focus} distance={Math.max(6, layout.height * 1.7)} quality={quality} reducedMotion={reducedMotion} onReady={props.onReady}>
      <Specimen model={model} reducedMotion={reducedMotion} live={!!props.liveEvents} />
    </Stage>
  )
}
