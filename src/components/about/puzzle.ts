/** Adjacent pieces use the same curve in opposite directions. IDs stay stable. */
export const columns = 10
export const rows = 10
export const cell = 70
export const size = columns * cell
export const margin = 30
export const viewSize = size + margin * 2
const columnWeights = [0.82, 1.16, 0.9, 1.24, 0.78, 1.08, 1.18, 0.84, 1.12, 0.88]
const rowWeights = [0.94, 1.18, 0.8, 1.06, 1.2, 0.84, 1.12, 0.82, 1.13, 0.91]
const columnEdges = [
  0,
  ...columnWeights.map((_, i) => columnWeights.slice(0, i + 1).reduce((a, b) => a + b, 0) * cell)
]
const rowEdges = [
  0,
  ...rowWeights.map((_, i) => rowWeights.slice(0, i + 1).reduce((a, b) => a + b, 0) * cell)
]
export function puzzleEdge(x: number, y: number, dx: number, dy: number, direction: number) {
  const point = (t: number, bump = 0) => `${x + dx * t - dy * bump},${y + dy * t + dx * bump}`
  if (!direction) return `L${point(1)}`
  return `L${point(0.34)} C${point(0.43)} ${point(0.32, -0.18 * direction)} ${point(0.5, -0.18 * direction)} C${point(0.68, -0.18 * direction)} ${point(0.57)} ${point(0.66)} L${point(1)}`
}
export function piecePath(row: number, col: number) {
  const x = columnEdges[col],
    y = rowEdges[row]
  const width = columnEdges[col + 1] - x,
    height = rowEdges[row + 1] - y
  const sign = (r: number, c: number) => ((r + c) % 2 ? 1 : -1)
  return (
    `M${x},${y} ` +
    puzzleEdge(x, y, width, 0, row ? sign(row, col) : 0) +
    puzzleEdge(x + width, y, 0, height, col < columns - 1 ? sign(row, col + 1) : 0) +
    puzzleEdge(x + width, y + height, -width, 0, row < rows - 1 ? -sign(row + 1, col) : 0) +
    puzzleEdge(x, y + height, 0, -height, col ? -sign(row, col) : 0) +
    'Z'
  )
}
export const pieces = Array.from({ length: rows * columns }, (_, index) => {
  const row = Math.floor(index / columns),
    col = index % columns
  return {
    id: `r${row + 1}-c${col + 1}`,
    row,
    col,
    x: columnEdges[col],
    y: rowEdges[row],
    width: columnEdges[col + 1] - columnEdges[col],
    height: rowEdges[row + 1] - rowEdges[row],
    path: piecePath(row, col)
  }
})
export interface PieceConfig {
  lit?: boolean
  image?: string
  label?: string
}
