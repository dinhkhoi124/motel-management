import { type FormEvent, useEffect, useRef, useState } from 'react'
import { ApiError } from '../api'
import { explain, explainField } from '../texts'

type Errors = Record<string, string>

/**
 * Sends a form and shows what is wrong with it. The API checks the fields, so the rules live in one place.
 * `missing` holds the text of each field that was left empty.
 */
export function useForm(send: (values: Record<string, string>) => Promise<unknown>, missing: Errors = {}) {
  const form = useRef<HTMLFormElement>(null)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [problem, setProblem] = useState<string>()

  useEffect(() => {
    if (Object.keys(errors).length > 0)
      form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
  }, [errors])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setProblem(undefined)
    setErrors({})
    try {
      await send(Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>)
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      const fields = error.code === 'invalid' ? (error.details.fields as Errors) : {}
      setErrors(
        Object.fromEntries(
          Object.entries(fields).map(([path, code]) => {
            // reading.water is the field named water.
            const name = path.split('.').at(-1) ?? path
            return [name, explainField(code, missing[name])]
          }),
        ),
      )
      if (error.code !== 'invalid') setProblem(explain(error))
    } finally {
      setBusy(false)
    }
  }

  return { busy, errors, problem, setErrors, props: { ref: form, onSubmit: submit, noValidate: true } }
}
