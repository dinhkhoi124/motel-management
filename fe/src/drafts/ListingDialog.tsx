import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError } from '../api'
import { CopyButton } from '../money/CopyButton'
import { explain, explainField } from '../texts'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/Notice'
import { Select } from '../ui/Select'
import { TextArea } from '../ui/TextArea'
import { askListing, noteOf, type Place } from './drafts'

const PLACES: Record<Place, string> = { zalo: 'Zalo, ngắn', facebook: 'Facebook, đầy đủ' }

/** A post for an empty room, to read, complete and copy. */
export function ListingDialog({
  room,
  onClose,
}: {
  room: { id: string; code: string }
  onClose: () => void
}) {
  const [place, setPlace] = useState<Place>('zalo')
  const [details, setDetails] = useState('')
  const [text, setText] = useState('')
  const [attempt, setAttempt] = useState(0)
  const write = useMutation({
    mutationFn: () => askListing({ roomId: room.id, place, details, attempt }),
    onSuccess: (draft) => {
      setText(draft.text)
      setAttempt(attempt + 1)
    },
  })
  const problem = write.error instanceof ApiError ? write.error : undefined
  const wrong = (problem?.details.fields as Record<string, string> | undefined)?.details
  return (
    <Dialog title={`Bài đăng phòng ${room.code}`} onClose={onClose}>
      {problem && !wrong && <Notice look="warning">{explain(problem)}</Notice>}
      <Select
        name="place"
        label="Đăng ở đâu"
        options={PLACES}
        value={place}
        onChange={(event) => setPlace(event.target.value as Place)}
      />
      <TextArea
        name="details"
        label="Phòng có gì, mỗi dòng một ý"
        rows={3}
        maxLength={500}
        placeholder="Diện tích, gác, máy lạnh, chỗ để xe"
        value={details}
        onChange={(event) => setDetails(event.target.value)}
        error={wrong && explainField(wrong)}
      />
      <Button
        look={text ? 'secondary' : 'primary'}
        className="w-full"
        busy={write.isPending}
        onClick={() => write.mutate()}
      >
        {text ? 'Viết lại' : 'Soạn bài'}
      </Button>
      {text && (
        <div className="mt-5">
          <TextArea
            name="listing"
            label="Nội dung"
            rows={9}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <p className="-mt-2 text-ink-soft text-small">
            {write.data && noteOf(write.data)} Thêm số điện thoại và địa chỉ vào cuối bài.
          </p>
          <div className="mt-2 flex justify-center">
            <CopyButton text={text} label="Chép bài" />
          </div>
        </div>
      )}
    </Dialog>
  )
}
