import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { findHeader } from './columns'
import { FileProblem, type Table, tableOfLines } from './read-file'

GlobalWorkerOptions.workerSrc = workerUrl

/** A piece of text and where it is on the page. */
export interface Piece {
  text: string
  left: number
  right: number
  y: number
  height: number
}

const MAX_PAGES = 30
/** Keeps the lines of one page far from those of the next. */
const PAGE = 100_000

/** A PDF knows where each text is, but not what a table is. The columns come from the places of the headings. */
export async function readPdf(bytes: ArrayBuffer): Promise<Table[]> {
  const loading = getDocument({ data: new Uint8Array(bytes) })
  try {
    const document = await loading.promise
    const lines: Piece[][] = []
    for (let number = 1; number <= Math.min(document.numPages, MAX_PAGES); number++) {
      const { items } = await (await document.getPage(number)).getTextContent()
      const pieces = items.flatMap((item) => {
        if (!('str' in item) || !item.str.trim()) return []
        const [, , , , left = 0, y = 0] = item.transform as number[]
        return [
          { text: item.str, left, right: left + item.width, y: y - number * PAGE, height: item.height || 10 },
        ]
      })
      lines.push(...linesOf(pieces))
    }
    // A scan is a picture of text.
    if (lines.length === 0) throw new FileProblem('scanned')
    const table = tableOf(lines)
    return table ? [table] : tableOfLines(lines.map((line) => line.map(({ text }) => text).join(' ')))
  } finally {
    await loading.destroy()
  }
}

/** Pieces on the same height are a line. Pieces that nearly touch are one cell. */
export function linesOf(pieces: Piece[]): Piece[][] {
  const lines: Piece[][] = []
  for (const piece of [...pieces].sort((a, b) => b.y - a.y)) {
    const line = lines.at(-1)
    if (line?.[0] && Math.abs(line[0].y - piece.y) < piece.height / 2) line.push(piece)
    else lines.push([piece])
  }
  return lines.map((line) => {
    const cells: Piece[] = []
    for (const piece of line.sort((a, b) => a.left - b.left)) {
      const last = cells.at(-1)
      const gap = last ? piece.left - last.right : Number.POSITIVE_INFINITY
      if (!last || gap > piece.height * 0.6) cells.push({ ...piece })
      else {
        last.text += (gap > piece.height * 0.15 ? ' ' : '') + piece.text
        last.right = Math.max(last.right, piece.right)
      }
    }
    return cells
  })
}

export function tableOf(lines: Piece[][]): Table | null {
  const header = findHeader(lines.map((line) => line.map(({ text }) => text)))
  const headings = header && lines[header.row]
  if (!header || !headings) return null
  const columnOf = (piece: Piece) => {
    const distances = headings.map((heading) =>
      Math.max(heading.left - piece.right, piece.left - heading.right, 0),
    )
    const center = (piece.left + piece.right) / 2
    const offsets = headings.map((heading) => Math.abs((heading.left + heading.right) / 2 - center))
    return headings
      .map((_, index) => index)
      .sort((a, b) => (distances[a] ?? 0) - (distances[b] ?? 0) || (offsets[a] ?? 0) - (offsets[b] ?? 0))[0]
  }
  const rows: { y: number; pieces: Piece[] }[] = []
  const loose: Piece[] = []
  for (const line of lines.slice(header.row + 1)) {
    const isRow = header.columns.code === undefined || line.some((p) => columnOf(p) === header.columns.code)
    if (isRow) rows.push({ y: line[0]?.y ?? 0, pieces: [...line] })
    else loose.push(...line)
  }
  // A long name takes several lines, above and below the line that holds the room. Text far from any room,
  // such as a signature, is not part of the table.
  for (const piece of loose) {
    const [row] = [...rows].sort((a, b) => Math.abs(a.y - piece.y) - Math.abs(b.y - piece.y))
    if (row && Math.abs(row.y - piece.y) < piece.height * 2.5) row.pieces.push(piece)
  }
  const textAt = (pieces: Piece[], column: number) =>
    pieces
      .filter((piece) => columnOf(piece) === column)
      .sort((a, b) => b.y - a.y || a.left - b.left)
      .map(({ text }) => text)
      .join(' ')
  return {
    name: 'Bảng',
    rows: [
      headings.map(({ text }) => text),
      ...rows.map(({ pieces }) => headings.map((_, column) => textAt(pieces, column))),
    ],
  }
}
