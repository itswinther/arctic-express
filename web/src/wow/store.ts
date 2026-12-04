// Scene state shared between the 3D scene and the DOM HUD, without re-rendering the canvas.
import { create } from 'zustand'
import { CUT_PX, RING_PX } from './theme'
import type { Handover } from './forest/types'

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
  /** The forest's last camera for this tree (sessionStorage), or null: the camera continues its motion. */
  handover: Handover | null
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
  handover: null,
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

/** The forest's key (forest/types.ts HANDOVER_KEY, repeated here so this module imports only its type). */
const HANDOVER_KEY = 'tervas.forest.handover'

/** Reads the forest's hand-over record once: null when missing, malformed, older than 10 s or for another case. */
export function takeHandover(caseId: string | null): Handover | null {
  try {
    const raw = sessionStorage.getItem(HANDOVER_KEY)
    if (!raw) return null
    // Not removed: React's dev double-render reads it twice; the 10 s limit and the case id keep it single-use.
    const h = JSON.parse(raw) as Handover
    const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
    if (!h || h.verificationId !== caseId || !num(h.at) || Date.now() - h.at > 10_000) return null
    if (![h.azimuth, h.polar, h.focusY, h.heightFrac, h.azimuthVel].every(num)) return null
    return { ...h, polar: Math.min(Math.max(h.polar, 0.3), 1.55), heightFrac: Math.min(Math.max(h.heightFrac, 0.05), 1.5), azimuthVel: Math.max(-3, Math.min(3, h.azimuthVel)) }
  } catch {
    return null
  }
}
