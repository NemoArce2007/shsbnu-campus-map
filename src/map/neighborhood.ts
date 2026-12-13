import * as THREE from 'three'
import type { Point } from '../data/campus'
import { atHeight, openRing } from './geometry'
import { canopy, type Foliage } from './canopy'
import { details } from './detailGeometry'
import { seeded } from './buildingMaterials'

// Only dress the existing OSM footprints. The roof pitches, bays and street
// planting are low-detail context for the aerial view, not surveyed landmarks.
export function neighborhood(group: THREE.Group, sprays: Foliage) {
  const trim = details()
  const random = seeded(643)
  const glazing = ['#4b5a60', '#34434c', '#69777d', '#879398']
  function building(points: Point[], top: number, levels: number) {
    const rim = openRing(points).map(p => atHeight(p, top))
    const pitch = (top - .27) / levels
    for (const [i, a] of rim.entries()) {
      const b = rim[(i+1) % rim.length]
      const length = a.distanceTo(b)
      if (length < .1) continue
      const yaw = Math.atan2(a.z - b.z, b.x - a.x)
      const center = a.clone().lerp(b, .5)
      trim.box(center.x, top + .06, center.z, length, .24, .22, '#c1c4bf', yaw)
      const bays = Math.floor(length / 3.05)
      for (let j = 0; j < levels; j++) {
        const y = .27 + (j + .52) * pitch
        if (j) trim.box(center.x, y - pitch * .52, center.z, length, .13, .16, '#c8c9c1', yaw)
        for (let k = 0; k < bays; k++) {
          const p = a.clone().lerp(b, (k + .5) / bays)
          const w = k % 5 === 2 ? 1.1 : 2.03
          trim.box(p.x, y, p.z, w, 1.51, .08, glazing[Math.floor(random()*4)], yaw)
          trim.box(p.x, y, p.z, .075, 1.55, .105, '#b0b4b2', yaw)
          trim.box(p.x, y - .78, p.z, w + .2, .112, .24, '#dddcd3', yaw)
        }
      }
    }
    if (rim.length !== 4) return
    const [a,b,c,d] = rim
    const [l,r,s,t] = a.distanceTo(b) > a.distanceTo(d) ? [a,b,c,d] : [b,c,d,a]
    const start = l.clone().lerp(t,.5), end = r.clone().lerp(s,.5)
    const yaw = Math.atan2(start.z - end.z, end.x - start.x)
    if (levels > 1) {
      const p = start.clone().lerp(end,.47)
      trim.box(p.x, top + .47, p.z, start.distanceTo(end) * .39, .94, 2.32, '#82888b', yaw)
      trim.box(p.x, top + .99, p.z, start.distanceTo(end) * .4, .12, 2.45, '#a2a8a6', yaw)
    } else {
      // The low southern outbuildings have a ridge parallel to the long side.
      const p = start.clone().lerp(end,.5)
      for (const sign of [-1,1]) {
        const angle = Math.atan2(1.52, l.distanceTo(t)*.5)
        const width = Math.hypot(1.52,l.distanceTo(t)*.5)
        const roof = new THREE.BoxGeometry(start.distanceTo(end),.19,width)
        roof.translate(0,0,sign*width*.5).rotateX(sign*angle).rotateY(yaw)
        trim.part(roof.translate(p.x, top + 1.65, p.z), '#818891')
      }
    }
  }
  function finish() {
    group.add(trim.mesh())
    const trees = canopy(() => 0, sprays)
    // The inner edge of this belt follows the outside of the south fence.
    for (let i = 0; i < 27; i++) {
      const x = 459 + i*19
      const z = 648 - (x - 444) * .053
      trees.shrub([x, z], 2.8, 1.23 + random()*.56, i % 2 ? 4 : 9)
      if (i % 4 === 2 || (i > 20 && i % 2 === 1)) {
        trees.tree([x, z + 3], 3.13 + random(), 6.2 + random()*2.21, i % 3 ? 4 : 6, true)
      }
    }
    for (const [a,b,count] of [
      [[990,142],[1012,617],20], [[65,27],[901,-14],29], [[37,310],[65,770],15],
      [[464,747],[710,727],8], [[823,703],[941,696],4],
    ] as [Point,Point,number][]) {
      for (let i = 0; i < count; i++) {
        const t = (i + random()*.45)/count
        const p: Point = [a[0] + (b[0]-a[0])*t + random()*3, a[1] + (b[1]-a[1])*t]
        // The mature row outside the east fence rises above the hall
        // in the garden view. Its height is estimated from the tour.
        const east = a[0] === 990
        const radius = (east ? 3.85 : 2.76) + random()*1.33
        const height = east ? 10.2 + random()*6.7 : 5.16 + random()*3.86
        trees.tree(p, radius, height, [4,5,9,4,6,9,4,7,9][i % 9], true)
      }
    }
    trees.finish(group)
  }
  return { building, finish }
}
