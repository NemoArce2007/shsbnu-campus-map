import type { createBuildings, wallFaces } from './buildingDetails'

type Model = ReturnType<typeof createBuildings>
type Wall = ReturnType<typeof wallFaces>[number]
type Door = [fraction: number, width: number, sill?: number, lintel?: number]
type Opening = { u: number; width: number }

// The blue outlines on Chen Qingyang's floor plan are door groups. Only
// exterior ones belong on these elevations. Distances are fractions from
// wall.start, not compass bearings. The plan itself isn't to scale.
const entrances = {
  dining: [[0.54, 2.22]],
  zhipuSouth: [[0.35, 2.82, 0.56, 3.03]],
  zhipuNorth: [[0.71, 2.08]],
  hallWest: [[0.157, 1.96]],
  hallSouth: [[0.538, 2.42]],
  boxueNorth: [[0.51, 4.62], [0.873, 2.17]],
  boxueNorthWing: [[0.52, 2.08]],
  boxueEast: [[0.86, 2.1]],
  boxueSouth: [[0.084, 2.12], [0.47, 5.56, 0.72, 3.56], [0.575, 1.86]],
  boxueWest: [[0.45, 5.24, 0.56, 3.26]],
  auditoriumWest: [[0.935, 1.82]],
  auditoriumEast: [[0.53, 1.84]],
  gymNorth: [[0.44, 5.38, 0.56, 3.63]],
  gymEast: [[0.04 + 1.5 * 0.92 / 9, 1.93, 0.17, 2.46]],
  innovation: [[0.12, 2.44], [0.69, 2.32]],
  scienceNorth: [[0.72, 4.56, 0.56, 3.11]],
  scienceEast: [[0.64, 2.21]],
  gallery: [[0.52, 2.58, 0.17, 2.83]],
} satisfies Record<string, Door[]>

type Entry = keyof typeof entrances
type Plinth = [height: number, thickness: number]

export function exteriorDoors(model: Model) {
  function install(wall: Wall, name: Entry, plinth?: Plinth) {
    const gaps: Opening[] = []
    let start = 0
    for (const [u, width, sill = 0.17, top = 2.68] of entrances[name]) {
      const gap = width + 0.44
      const half = gap / (2 * wall.length)
      if (plinth) model.strip(wall, ...plinth, 'granite', start, u - half)
      start = u + half
      gaps.push({ u, width: gap })
      model.glassDoors(wall, u, width, sill, top)
      if (sill < 0.2) {
        model.onWall(wall, u, 0.125, width + 0.46, 0.1, 0.74, 'granite', 0.36)
        model.onWall(wall, u, top + 0.068, gap, 0.13, 0.32, 'anodized', 0.16)
      }
    }
    if (plinth) model.strip(wall, ...plinth, 'granite', start, 1)
    return gaps
  }
  return install
}
