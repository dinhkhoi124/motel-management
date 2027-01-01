import { type ReactNode, useEffect, useRef } from 'react'
import { Icon } from './icons'

/** Open for as long as it is rendered. Escape and the cross close it. */
export function Dialog(props: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => dialog.current?.showModal(), [])
  return (
    <dialog
      ref={dialog}
      onClose={props.onClose}
      aria-labelledby="dialog-title"
      className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-auto rounded-t-[18px] bg-surface p-5 pb-[calc(20px+env(safe-area-inset-bottom))] text-ink backdrop:bg-[#0f1b29]/50 wide:m-auto wide:max-w-[480px] wide:rounded-[18px] wide:p-6"
    >
      <header className="mb-4 flex items-start gap-3">
        <h2 id="dialog-title" className="flex-1 pt-2 font-bold text-[22px] leading-tight">
          {props.title}
        </h2>
        <button
          type="button"
          aria-label="Đóng"
          onClick={() => dialog.current?.close()}
          className="-mt-1 -mr-3 grid size-12 flex-none place-items-center rounded-control"
        >
          <Icon name="close" />
        </button>
      </header>
      {props.children}
    </dialog>
  )
}
