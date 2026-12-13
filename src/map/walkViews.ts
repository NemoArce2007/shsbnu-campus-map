import type { Point } from '../data/campus'

interface WalkView {
  label: string
  eye: Point
  lookAt: Point
  height: number
  halfHeight: number
  halfWidth: number
}

// Eye and target are expressed on the same ground plan as the location labels.
// The controls remain live at either end of the transition.
export const walkViews: Record<string, WalkView | undefined> = {
  garden: { label: '走上石阶', eye: [589, 297], lookAt: [633, 301], height: 1.31, halfHeight: 4.10, halfWidth: 4.15 },
  bridge: { label: '走到桥头', eye: [725, 289], lookAt: [732, 329], height: 1.04, halfHeight: 4.12, halfWidth: 3.85 },
  boxue: { label: '走到南门', eye: [663, 279], lookAt: [669, 243], height: 1.92, halfHeight: 3.25, halfWidth: 4.82 },
  gate: { label: '近看校名墙', eye: [30, 226], lookAt: [58, 200], height: 1.73, halfHeight: 3.92, halfWidth: 5.36 },
}
