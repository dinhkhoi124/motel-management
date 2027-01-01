import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type ChangeEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError, api } from '../api'
import { leasesQuery, reloadRooms, roomsQuery } from '../rooms/rooms'
import { explain, explainField } from '../texts'
import { Button } from '../ui/Button'
import { Checkbox } from '../ui/Checkbox'
import { Card } from '../ui/Facts'
import { Notice } from '../ui/Notice'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Select } from '../ui/Select'
import { type Columns, FIELDS, type FieldName, findHeader, type Header } from './columns'
import { type Draft, FIELD_NAMES, missingFields, readDrafts, toRow } from './drafts'
import { FillCard } from './FillCard'
import { RowDialog } from './RowDialog'
import { RowList } from './RowList'
import { FileProblem, readTables, type Table } from './read-file'

const FILE_PROBLEMS: Record<FileProblem['code'], string> = {
  type: 'Chỉ đọc được file Excel (.xlsx), Word (.docx) và PDF.',
  old_type: 'File kiểu cũ (.xls, .doc). Mở file trên máy tính, chọn Lưu thành .xlsx hoặc .docx rồi thử lại.',
  too_large: 'File quá lớn, chỉ nhận dưới 10 MB.',
  unreadable: 'Không mở được file. File có thể bị hỏng hoặc đang đặt mật khẩu.',
  scanned: 'PDF này là ảnh chụp nên không đọc được chữ. Hãy dùng file Excel hoặc Word, hoặc nhập tay.',
  empty: 'Không thấy bảng nào trong file.',
}

interface Source {
  tables: Table[]
  chosen: number
  header: Header
}

/** Without known headings, the first row is taken as the headings and the person chooses the columns. */
function headerOf({ rows }: Table): Header {
  const headings = (rows[0] ?? []).map((cell) => String(cell ?? '').trim())
  return findHeader(rows) ?? { row: 0, headings, columns: {} }
}

const draftsOf = (table: Table | undefined, header: Header, columns: Columns) =>
  readDrafts(table?.rows.slice(header.row + 1) ?? [], columns)

export function ImportPage() {
  const queries = useQueryClient()
  const navigate = useNavigate()
  const rooms = useQuery(roomsQuery)
  const leases = useQuery(leasesQuery)
  const [source, setSource] = useState<Source>()
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [editing, setEditing] = useState<number>()
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string>()

  if (rooms.isPending || leases.isPending) return <Loading />
  if (!rooms.data) return <LoadFailed error={rooms.error} onRetry={rooms.refetch} />
  if (!leases.data) return <LoadFailed error={leases.error} onRetry={leases.refetch} />

  function use(tables: Table[], chosen: number) {
    const table = tables[chosen]
    if (!table) return
    const header = headerOf(table)
    setSource({ tables, chosen, header })
    setDrafts(draftsOf(table, header, header.columns))
    setConsent(false)
    setProblem(undefined)
  }

  async function open(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    setBusy(true)
    setProblem(undefined)
    try {
      const tables = await readTables(file)
      // Excel files often start with an empty or unrelated sheet.
      const counts = tables.map((table) => Object.keys(findHeader(table.rows)?.columns ?? {}).length)
      use(tables, counts.indexOf(Math.max(...counts)))
    } catch (error) {
      if (!(error instanceof FileProblem)) throw error
      setProblem(FILE_PROBLEMS[error.code])
    } finally {
      setBusy(false)
      // The same file can be chosen again after it was corrected.
      input.value = ''
    }
  }

  function moveColumn(field: FieldName, column: string) {
    if (!source) return
    const columns = { ...source.header.columns }
    if (column === '') delete columns[field]
    else columns[field] = Number(column)
    const header = { ...source.header, columns }
    setSource({ ...source, header })
    setDrafts(draftsOf(source.tables[source.chosen], header, columns))
  }

  const change = (draft: Draft) => setDrafts(drafts.map((old) => (old.id === draft.id ? draft : old)))
  const kept = drafts.filter(({ skipped }) => !skipped)
  const incomplete = kept.filter((draft) => missingFields(draft).length > 0)

  async function save() {
    setProblem(undefined)
    if (incomplete.length > 0) {
      setProblem(
        `Còn ${incomplete.length} phòng thiếu thông tin. Chạm vào phòng để nhập thêm, hoặc bỏ qua phòng đó.`,
      )
      return
    }
    setBusy(true)
    try {
      await api('POST', '/imports', { rows: kept.map((draft) => toRow(draft, consent)) })
      await reloadRooms(queries)
      navigate('/phong')
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      if (error.code === 'invalid') {
        const fields = Object.entries(error.details.fields as Record<string, string>)
        const errorsOf = (index: number) =>
          Object.fromEntries(
            fields
              .filter(([path]) => path.startsWith(`rows.${index}.`))
              .map(([path, code]) => [path.split('.').at(-1), explainField(code)]),
          )
        setDrafts(
          drafts.map((draft) => ({ ...draft, errors: draft.skipped ? {} : errorsOf(kept.indexOf(draft)) })),
        )
        setProblem('Chưa lưu phòng nào. Xem lại các phòng có dòng chữ đỏ.')
      } else setProblem(explain(error))
    } finally {
      setBusy(false)
    }
  }

  const occupied = new Set(leases.data.map(({ roomId }) => roomId))
  const known = new Map(rooms.data.map(({ id, code }) => [code, occupied.has(id)]))
  const edited = drafts.find(({ id }) => id === editing)
  return (
    <Page title="Nhập từ file" back="/phong">
      <div className="flex flex-col gap-5">
        <Card title={source ? undefined : 'Chọn file đang dùng'}>
          {!source && (
            <p className="mb-4">
              Nhận file Excel (.xlsx), Word (.docx) hoặc PDF có danh sách phòng. Anh chị xem lại và sửa được
              trước khi lưu.
            </p>
          )}
          {problem && !source && <Notice look="warning">{problem}</Notice>}
          <label className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-control border border-line-strong bg-surface px-[18px] py-2.5 font-semibold focus-within:outline-3 focus-within:outline-primary hover:bg-page">
            {busy && !source ? 'Đang đọc file' : source ? 'Chọn file khác' : 'Chọn file'}
            <input
              type="file"
              className="sr-only"
              disabled={busy}
              accept=".xlsx,.docx,.pdf,.xls,.doc"
              onChange={open}
            />
          </label>
          <p className="mt-3 text-ink-soft text-small">File được đọc ngay trên máy này, không gửi đi đâu.</p>
        </Card>

        {source && (
          <>
            <ColumnsCard
              source={source}
              onTable={(chosen) => use(source.tables, chosen)}
              onMove={moveColumn}
            />
            {drafts.length === 0 ? (
              <Notice look="warning">
                Chưa thấy phòng nào. Chọn lại cột Số phòng ở trên, hoặc chọn file khác.
              </Notice>
            ) : (
              <>
                <FillCard drafts={drafts} onFill={setDrafts} />
                <RowList drafts={drafts} known={known} onOpen={setEditing} />
                <Card>
                  {problem && <Notice look="warning">{problem}</Notice>}
                  {kept.some(({ values }) => values.idNumber) && (
                    <div className="mb-4">
                      <Checkbox
                        name="idNumberConsent"
                        label="Những người thuê này đồng ý cho lưu CCCD"
                        checked={consent}
                        onChange={(event) => setConsent(event.target.checked)}
                      />
                      {!consent && (
                        <p className="text-ink-soft text-small">Chưa đánh dấu thì số CCCD không được lưu.</p>
                      )}
                    </div>
                  )}
                  <Button
                    look="primary"
                    className="w-full"
                    busy={busy}
                    disabled={kept.length === 0}
                    onClick={save}
                  >
                    Lưu {kept.length} phòng
                  </Button>
                </Card>
              </>
            )}
          </>
        )}
      </div>
      {edited && (
        <RowDialog
          draft={edited}
          onSave={(draft) => {
            change(draft)
            setEditing(undefined)
          }}
          onClose={() => setEditing(undefined)}
        />
      )}
    </Page>
  )
}

function ColumnsCard(props: {
  source: Source
  onTable: (chosen: number) => void
  onMove: (field: FieldName, column: string) => void
}) {
  const { tables, chosen, header } = props.source
  const found = FIELD_NAMES.filter((field) => header.columns[field] !== undefined)
  const options = {
    '': 'Không có trong file',
    ...Object.fromEntries(header.headings.map((text, index) => [String(index), text || `Cột ${index + 1}`])),
  }
  return (
    <Card>
      {tables.length > 1 && (
        <Select
          name="table"
          label="Bảng trong file"
          value={String(chosen)}
          onChange={(event) => props.onTable(Number(event.target.value))}
          options={Object.fromEntries(tables.map(({ name }, index) => [String(index), name]))}
        />
      )}
      <details open={header.columns.code === undefined || undefined}>
        <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-primary">
          Nhận ra {found.length} cột, chạm để xem và sửa
        </summary>
        <div className="grid gap-x-4 pt-2 wide:grid-cols-2">
          {FIELD_NAMES.map((field) => (
            <Select
              key={field}
              name={`column-${field}`}
              label={FIELDS[field]}
              value={String(header.columns[field] ?? '')}
              onChange={(event) => props.onMove(field, event.target.value)}
              options={options}
            />
          ))}
        </div>
        <p className="text-ink-soft text-small">Đổi cột sẽ đọc lại file, phần đã sửa bên dưới sẽ mất.</p>
      </details>
    </Card>
  )
}
