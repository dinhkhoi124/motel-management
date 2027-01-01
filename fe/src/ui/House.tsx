const FLOORS = 3
const DOORS = 8
const LENGTH = 9.6
const DEPTH = 3.4
const FLOOR_HEIGHT = 1.5
const TOP = FLOORS * FLOOR_HEIGHT
const SCALE = 30
// Two rooms without a light, so that the house looks lived in.
const DARK = ['0-3', '2-5']

type Point = [x: number, y: number, z: number]
type Shape = { points: Point[]; fill: string; dashed?: boolean }

const project = ([x, y, z]: Point) =>
  `${((x - y) * 0.866 * SCALE + DEPTH * 0.866 * SCALE + 82).toFixed(1)},${((x + y) * 0.5 * SCALE - z * SCALE + TOP * SCALE + 22).toFixed(1)}`

function box([x, y, z]: Point, length: number, depth: number, height: number, fills: string[]): Shape[] {
  const [x2, y2, z2] = [x + length, y + depth, z + height]
  const [top = '', front = '', side = ''] = fills
  const shape = (fill: string, points: Point[]) => ({ fill, points })
  return [
    shape(top, [[x, y, z2], [x2, y, z2], [x2, y2, z2], [x, y2, z2]]), // biome-ignore format: one corner per pair
    shape(front, [[x, y2, z], [x2, y2, z], [x2, y2, z2], [x, y2, z2]]), // biome-ignore format: one corner per pair
    shape(side, [[x2, y, z], [x2, y2, z], [x2, y2, z2], [x2, y, z2]]), // biome-ignore format: one corner per pair
  ]
}

const onFront = (x1: number, x2: number, z1: number, z2: number): Point[] => [
  [x1, DEPTH, z1],
  [x2, DEPTH, z1],
  [x2, DEPTH, z2],
  [x1, DEPTH, z2],
]

function build(): Shape[] {
  const shapes = [
    ...box([-1, -0.9, -0.22], LENGTH + 2, DEPTH + 2.9, 0.22, ['#D5E2F7', '#BCD0F0', '#A9C1E8']),
    ...box([0, 0, 0], LENGTH, DEPTH, TOP, ['#FFFFFF', '#FFFFFF', '#CFDDF3']),
  ]
  for (let floor = 0; floor < FLOORS; floor++) {
    const z = floor * FLOOR_HEIGHT
    for (let door = 0; door < DOORS; door++) {
      const x = door * 1.2 + 0.14
      const dashed = DARK.includes(`${floor}-${door}`)
      shapes.push(
        { points: onFront(x, x + 0.42, z + 0.05, z + 1.08), fill: dashed ? '#FFFFFF' : '#1D5FD1', dashed },
        {
          points: onFront(x + 0.54, x + 0.94, z + 0.5, z + 1.08),
          fill: dashed ? '#FFFFFF' : '#A9C8F8',
          dashed,
        },
      )
    }
    if (floor > 0)
      shapes.push(...box([0, DEPTH, z - 0.08], LENGTH, 0.42, 0.08, ['#E9F0FC', '#8FB2EA', '#7FA3DD']))
  }
  return [
    ...shapes,
    ...box([-0.25, -0.25, TOP], LENGTH + 0.5, DEPTH + 0.8, 0.2, ['#1D5FD1', '#174CA8', '#123D88']),
    ...box([7.3, 0.7, TOP + 0.2], 1.1, 1.1, 0.8, ['#E9F0FC', '#C6D7F2', '#A9C1E8']),
  ]
}

const HOUSE = build()

/** The illustration of the sign-in page. */
export function House({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 474 420" aria-hidden="true" className={className}>
      {HOUSE.map(({ points, fill, dashed }) => {
        const corners = points.map(project).join(' ')
        return (
          <polygon
            key={corners}
            points={corners}
            fill={fill}
            stroke={dashed ? '#8494A5' : undefined}
            strokeDasharray={dashed ? '3 2' : undefined}
          />
        )
      })}
    </svg>
  )
}
