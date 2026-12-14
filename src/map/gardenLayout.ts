import type { Point } from '../data/campus'
import type { GardenHabit } from './canopy'

// Use the north-up frame of the PR #12 tour for the layout of the
// crown groups and the oblique views for visible trunks and clearances.
// Coordinates are plan units. Radius and height are estimates in metres.
type Tree = [at: Point, radius: number, height: number, tint: number, habit?: GardenHabit]

export const gardenTrees: Tree[] = [
  // North edge. Keep the wood marker and the inscription visible from 博学楼.
  [[600, 286], 2.82, 6.87, 9], [[617, 288], 4.25, 8.23, 10],
  [[636, 288], 3.32, 6.68, 9], [[648, 289], 2.03, 4.81, 4],
  [[669, 302], 1.65, 3.54, 10], [[691, 311], 1.81, 4.98, 7],
  [[707, 289], 3.36, 11.87, 9], [[711.17, 307.58], 3.02, 8.89, 9, 'overhang'],

  // West stream. The open slope is east of the bend, not inside the grove.
  [[582, 305], 2.95, 6.55, 9], [[596, 311], 4.33, 9.69, 10],
  [[594, 341], 3.39, 8.03, 6], [[596, 352], 1.94, 6.24, 5],
  [[588, 367], 4.06, 7.96, 10], [[611, 381], 2.36, 8.14, 7],
  [[597, 389], 3.31, 6.82, 9], [[640, 379], 2.93, 5.76, 10],
  [[623, 408], 1.81, 5.45, 5], [[646, 384], 1.69, 3.6, 9],

  // West of 长亭, stagger the crowns on either side of the ascending steps.
  [[578, 412], 2.24, 5.2, 10], [[593, 414], 3.49, 7.35, 9],
  [[603, 430], 3.38, 6.67, 9], [[583, 438], 3.22, 6.78, 6],
  [[614, 449], 2.98, 6.36, 9], [[589, 459], 2.72, 8.04, 5],
  [[578, 476], 2.61, 6.42, 6], [[619, 472], 1.98, 4.37, 9],
  [[579, 505], 3.42, 7.53, 9], [[600, 504], 3.37, 8.54, 6],
  [[639, 416], 2.42, 4.93, 10], [[646, 442], 2.81, 5.72, 9],
  [[663, 424], 2.34, 5.88, 9],

  // The taller southern group is east of the through path, above the tables.
  [[661, 486], 3.61, 8.02, 6], [[685, 457], 3.07, 7.62, 10],
  [[690, 472], 3.79, 9.14, 10], [[681, 489], 1.51, 4.16, 7],
  [[697, 499], 4.21, 9.49, 10], [[713, 490], 3.06, 8.25, 9],
  [[711, 470], 3.34, 8.89, 10], [[708, 454], 3.18, 9.17, 10],

  // The group seen through the parapets belongs to the junction farther
  // south. Leave daylight between the sails, the crossing and the two banks.
  [[681, 345], 2.28, 5.08, 9], [[700, 397], 2.78, 8.65, 10],
  [[704, 408], 1.95, 5.28, 9], [[718, 390], 2.83, 9.15, 10, 'spreading'],
  [[748, 368], 2.58, 7.68, 9, 'waterside'],

  // The gold tree at the inner corner and the lower tier by the east bank.
  [[790, 280], 2.61, 13.12, 4, 'upright'], [[782, 293], 2.69, 7.21, 10],
  [[804, 308], 1.92, 5.85, 7],
  [[797, 322], 2.86, 6.61, 10], [[801, 345], 2.26, 7.32, 10],
  [[784, 363], 2.63, 8.24, 9], [[769.7, 363], 2.53, 7.52, 5],
]

// Isolated trees planted in the paved margin facing the gym, outside the
// garden lawn. Give these a tree pit and keep the gym entrances unobstructed.
export const vergeTrees: Tree[] = [
  [[507, 276], 2.28, 8.49, 7], [[555, 265], 2.63, 8.12, 5],
  [[561, 307], 2.35, 5.76, 9], [[565, 409], 1.89, 4.68, 10],
  [[561, 455], 1.64, 4.12, 9], [[565, 484], 2.18, 5.04, 9],
]

export const bridgeWillow: Point = [739.15, 302.75]
export const islandWillow: Point = [639, 350]
export const northShoreWillow: Point = [771, 294]
export const gardenLamps: Point[] = [[717, 284], [742.6, 368], [718, 419.75], [634, 409]]

// Larger boulders visible from both the lawn and bridge. The small stones
// between them can still follow the generated shoreline.
export const bankBoulders: [point: Point, radius: number][] = [
  [[744.8, 343.9], .51], [[763.4, 344.3], .55], [[780, 335], .37],
  [[766, 301], .44], [[749, 305], .36], [[706, 322.1], .42],
  [[668.2, 323.1], .36], [[681, 337], .34],
]
