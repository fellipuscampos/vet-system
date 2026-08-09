"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"

/** <form> sem modal e sem confirmação (ex: "Baixar" parcela, "Marcar
 * contato") que ainda assim precisa de refresh explícito depois da server
 * action — ver comentário em auto-close-form.tsx. Pra ações que precisam de
 * confirmação, usar ConfirmForm; pra criação dentro de modal, AutoCloseForm. */
export function RefreshForm({
  action,
  children,
  className,
}: {
  action: (formData: FormData) => Promise<void>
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
          router.refresh()
        })
      }
      className={className}
    >
      {children}
    </form>
  )
}
