// The exported component from CONTRACT.md: one company's web history as a tree and its ring cross-section.
// The name CoreSample is fixed by the contract; the visual is a tree core (growth rings).
import { useEffect, useMemo } from 'react'
import type * as THREE from 'three'
import type { AgentEvent, Layer, Verification } from '../../../shared/contract'
import { toTreeModel } from './rings'
import { Specimen, specimenLayout } from './Specimen'
import { Stage, pickQuality } from './Stage'
import { useReducedMotion } from './useReducedMotion'
import { useWow } from './store'
import { CUT_PX, RING_PX } from './theme'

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
  useEffect(() => useWow.getState().setRingCount(model.rings.length), [model])
  // focusFlagId: cut the disc out, run the readout to that ring and open its evidence.
  useEffect(() => {
    if (!props.focusFlagId) return
    const ring = model.rings.find((r) => r.flags.some((f) => f.id === props.focusFlagId))
    if (!ring) return
    const st = useWow.getState()
    st.addScroll(CUT_PX + ring.index * RING_PX + 1 - st.scroll)
    st.select({ modelId: model.id, ring: ring.index })
  }, [props.focusFlagId, model])
  return (
    <Stage views={layout} quality={quality} reducedMotion={reducedMotion} onReady={props.onReady}>
      <Specimen model={model} reducedMotion={reducedMotion} />
    </Stage>
  )
}
