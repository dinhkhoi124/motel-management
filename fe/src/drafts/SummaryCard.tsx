import { useMutation } from '@tanstack/react-query'
import { ApiError } from '../api'
import { CopyButton } from '../money/CopyButton'
import { explain } from '../texts'
import { Button } from '../ui/Button'
import { Card } from '../ui/Facts'
import { Notice } from '../ui/Notice'
import { askSummary } from './drafts'

/** The figures of the page in a few sentences, only when somebody asks. */
export function SummaryCard({ period }: { period: string }) {
  const write = useMutation({ mutationFn: () => askSummary(period) })
  return (
    <Card title="Tóm tắt bằng lời">
      {write.error instanceof ApiError && <Notice look="warning">{explain(write.error)}</Notice>}
      {write.data ? (
        <>
          <p aria-live="polite" className="whitespace-pre-wrap">
            {write.data.text}
          </p>
          <div className="mt-2 flex gap-5">
            <CopyButton text={write.data.text} label="Chép" />
            <Button look="link" busy={write.isPending} onClick={() => write.mutate()}>
              Viết lại
            </Button>
          </div>
        </>
      ) : (
        <Button className="w-full" busy={write.isPending} onClick={() => write.mutate()}>
          Viết tóm tắt
        </Button>
      )}
    </Card>
  )
}
