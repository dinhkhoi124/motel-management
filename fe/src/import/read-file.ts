/** A cell as the file holds it. */
export type Cell = string | number | boolean | Date | null
export interface Table {
  name: string
  rows: Cell[][]
}

/** `code` is explained in ImportPage. */
export class FileProblem extends Error {
  constructor(readonly code: 'type' | 'old_type' | 'too_large' | 'unreadable' | 'scanned' | 'empty') {
    super(code)
  }
}

const MAX_BYTES = 10 * 1024 * 1024

/**
 * Every table in an Excel, Word or PDF file. All of it happens in the browser, and the file is not sent
 * anywhere. The readers are large, so they load only when they are needed.
 */
export async function readTables(file: File): Promise<Table[]> {
  const type = file.name.split('.').at(-1)?.toLowerCase()
  if (type === 'xls' || type === 'doc') throw new FileProblem('old_type')
  if (type !== 'xlsx' && type !== 'docx' && type !== 'pdf') throw new FileProblem('type')
  if (file.size > MAX_BYTES) throw new FileProblem('too_large')
  let tables: Table[]
  try {
    const bytes = await file.arrayBuffer()
    if (type === 'xlsx') tables = await readExcel(bytes)
    else if (type === 'docx') tables = await (await import('./read-word')).readWord(bytes)
    else tables = await (await import('./read-pdf')).readPdf(bytes)
  } catch (error) {
    if (error instanceof FileProblem) throw error
    throw new FileProblem('unreadable')
  }
  const filled = tables.filter(({ rows }) => rows.length > 1)
  if (filled.length === 0) throw new FileProblem('empty')
  return filled
}

async function readExcel(bytes: ArrayBuffer): Promise<Table[]> {
  // This build needs no web worker, which the security policy of the site would block.
  const { default: read } = await import('read-excel-file/universal-single-thread')
  return (await read(bytes)).map(({ sheet, data }) => ({ name: sheet, rows: data }))
}

/** Lines such as "Họ tên: …" as a table with one row, for a contract without a table. */
export function tableOfLines(lines: string[]): Table[] {
  const pairs = lines.flatMap((line) => {
    const [, label, value] = /^[^\p{L}]*([^:]{2,40}):\s*(\S.*)$/u.exec(line) ?? []
    return label && value ? [[label, value] as const] : []
  })
  if (pairs.length < 2) return []
  return [{ name: 'Nội dung', rows: [pairs.map(([label]) => label), pairs.map(([, value]) => value)] }]
}
