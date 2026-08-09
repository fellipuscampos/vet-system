"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"

/** <form> que pede confirmação nativa antes de disparar a server action —
 * pra ações difíceis de desfazer ou que afetam vários registros de uma vez
 * (desativar, estornar, pagar em lote). Ações rotineiras de baixo risco
 * (ex: baixar 1 parcela) não usam isso de propósito, pra não virar atrito
 * no fluxo mais comum do dia. */
export function ConfirmForm({
  action,
  confirmMsg,
  children,
  className,
}: {
  action: (formData: FormData) => Promise<void>
  confirmMsg: string
  children: React.ReactNode
  className?: string
}) {
  const router = useRouter()
  const [, startTransition] = useTransition()

  return (
    <form
      action={(fd) =>
        startTransition(async () => {
          await action(fd)
          // ver comentário equivalente em auto-close-form.tsx
          router.refresh()
        })
      }
      onSubmit={(e) => {
        if (!window.confirm(confirmMsg)) e.preventDefault()
      }}
      className={className}
    >
      {children}
    </form>
  )
}
