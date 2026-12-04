// Scene state shared between the 3D scene and the DOM HUD, without re-rendering the canvas.
import { create } from 'zustand'
import { CUT_PX, RING_PX } from './theme'

/** A ring of a tree; `flag` names the finding the viewer picked on it (a ring can hold several). */
export type RingRef = { modelId: string; ring: number; flag?: string }

type WowState = {
  hover: RingRef | null
  selected: RingRef | null
  /** Accumulated scroll in px: 0..CUT_PX slices the disc out, then one ring per RING_PX (oldest → newest). */
  scroll: number
  ringCount: number
  readyAt: number | null
  compare: boolean
  /** Arrived from the forest's hand-over: the tree is already grown and the camera starts at its overview pose. */
  instant: boolean
  setHover: (r: RingRef | null) => void
  select: (r: RingRef | null) => void
  addScroll: (dy: number) => void
  resetScroll: () => void
  setRingCount: (n: number) => void
  setReady: () => void
  toggleCompare: () => void
}

export const useWow = create<WowState>((set) => ({
  hover: null,
  selected: null,
  scroll: 0,
  ringCount: 0,
  readyAt: null,
  compare: false,
  instant: false,
  setHover: (hover) => set({ hover }),
  select: (selected) => set({ selected }),
  addScroll: (dy) =>
    set((s) => ({ scroll: Math.min(Math.max(s.scroll + dy, 0), CUT_PX + Math.max(s.ringCount, 1) * RING_PX) })),
  resetScroll: () => set({ scroll: 0, selected: null }),
  setRingCount: (ringCount) => set({ ringCount }),
  setReady: () => set((s) => (s.readyAt ? s : { readyAt: performance.now() })),
  toggleCompare: () => set((s) => ({ compare: !s.compare, selected: null, scroll: 0 })),
}))

/** 0..1, how far the disc has been cut out of the trunk. */
export const cutOf = (scroll: number) => Math.min(scroll / CUT_PX, 1)

/** The ring the date readout has reached (oldest = 0), or -1 before the cut is finished. */
export const scrubOf = (scroll: number, ringCount: number) =>
  scroll < CUT_PX ? -1 : Math.min(Math.floor((scroll - CUT_PX) / RING_PX), ringCount - 1)
