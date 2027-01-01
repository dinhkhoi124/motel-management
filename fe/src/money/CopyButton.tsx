import { useEffect, useState } from 'react'
import { Button } from '../ui/Button'

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'ready' | 'copied' | 'failed'>('ready')
  useEffect(() => {
    if (state !== 'copied') return
    const timer = setTimeout(() => setState('ready'), 2000)
    return () => clearTimeout(timer)
  }, [state])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed')
    }
  }
  return (
    <Button look="link" onClick={copy}>
      {{ ready: label, copied: 'Đã chép', failed: 'Không chép được' }[state]}
    </Button>
  )
}
