// The scene behind CoreSample (CoreSample.tsx): loaded lazily so importing the wow module stays light.
import { useEffect, useLayoutEffect, useMemo } from 'react'
import { applyLiveEvents, type CoreSampleProps } from './CoreSample'
import { toTreeModel } from './rings'
import { Specimen, specimenLayout } from './Specimen'
import { Stage, pickQuality } from './Stage'
import { useReducedMotion } from './useReducedMotion'
import { useWow } from './store'
import { CUT_PX, RING_PX } from './theme'

export default function CoreSampleScene(props: CoreSampleProps) {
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
  // The scene store is shared with /wow: a case page never inherits /wow's hand-over state.
  useLayoutEffect(() => useWow.setState({ instant: false, handover: null }), [])
  useEffect(() => useWow.getState().setRingCount(model.rings.length), [model])
  // focusFlagId: cut the disc out, run the readout to that ring and open its evidence.
  useEffect(() => {
    if (!props.focusFlagId) return
    const ring = model.rings.find((r) => r.flags.some((f) => f.id === props.focusFlagId))
    if (!ring) return
    const st = useWow.getState()
    st.addScroll(CUT_PX + ring.index * RING_PX + 1 - st.scroll)
    st.select({ modelId: model.id, ring: ring.index, flag: props.focusFlagId })
  }, [props.focusFlagId, model])
  return (
    <Stage views={layout} quality={quality} reducedMotion={reducedMotion} onReady={props.onReady}>
      <Specimen model={model} reducedMotion={reducedMotion} />
    </Stage>
  )
}
