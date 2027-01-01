import { strFromU8, unzipSync } from 'fflate'
import { FileProblem, type Table, tableOfLines } from './read-file'

const MAX_TEXT_BYTES = 30 * 1024 * 1024

/** A .docx file is a zip with its text in word/document.xml. */
export function readWord(bytes: ArrayBuffer): Table[] {
  const files = unzipSync(new Uint8Array(bytes), {
    filter: ({ name, originalSize }) => {
      if (name !== 'word/document.xml') return false
      if (originalSize > MAX_TEXT_BYTES) throw new FileProblem('too_large')
      return true
    },
  })
  const text = files['word/document.xml']
  if (!text) throw new FileProblem('unreadable')
  const document = new DOMParser().parseFromString(strFromU8(text), 'application/xml')
  const tables = named(document, 'tbl').map((table, index) => ({
    name: `Bảng ${index + 1}`,
    rows: children(table, 'tr').map((row) =>
      children(row, 'tc').flatMap((cell) => {
        const span = Number(named(cell, 'gridSpan')[0]?.getAttribute('w:val') ?? 1)
        return [paragraphs(cell).join(' ').trim() || null, ...Array(Math.min(span, 50) - 1).fill(null)]
      }),
    ),
  }))
  return tables.length > 0 ? tables : tableOfLines(paragraphs(document))
}

const named = (node: Document | Element, name: string) => [...node.getElementsByTagName(`w:${name}`)]
const children = (node: Element, name: string) => [...node.children].filter((c) => c.tagName === `w:${name}`)
const paragraphs = (node: Document | Element) =>
  named(node, 'p').map((paragraph) =>
    [...paragraph.getElementsByTagName('*')]
      .map(({ tagName, textContent }) =>
        tagName === 'w:t' ? textContent : tagName === 'w:tab' || tagName === 'w:br' ? ' ' : '',
      )
      .join(''),
  )
