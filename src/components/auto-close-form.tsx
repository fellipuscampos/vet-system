"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useModalClose } from "./modal"

/** <form> que fecha o modal automaticamente quando a server action resolve
 * com sucesso — sem isso, o modal de criação fica aberto até o usuário
 * clicar em fechar manualmente, e o backdrop do <dialog> nativo intercepta
 * cliques em qualquer conteúdo atrás dele.
 *
 * Erro de validação (ex: "Preço precisa ser maior que zero") é pego aqui e
 * mostrado inline — sem o try/catch, o erro subia sem tratamento até o error
 * boundary genérico do painel e substituía a página inteira. */
export function AutoCloseForm({
  action,
  children,
  className,
}: {
  action: (formData: FormData) => Promise<void>
  children: React.ReactNode
  className?: string
}) {
  const close = useModalClose()
  const router = useRouter()
  const [erro, setErro] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <form
      action={(fd) =>
        startTransition(async () => {
          setErro(null)
          try {
            await action(fd)
            close()
            // revalidatePath no server invalida o cache do servidor, mas não
            // necessariamente o Router Cache do cliente a tempo — refresh()
            // explícito garante que a lista mostra o registro recém-criado
            // (achado real: sem isso, a UI intermitentemente mostrava o
            // estado anterior à escrita logo após o submit)
            router.refresh()
          } catch (e) {
            setErro(e instanceof Error ? e.message : "Erro ao salvar")
          }
        })
      }
      className={className}
    >
      {erro && (
        <p className="mb-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          {erro}
        </p>
      )}
      {children}
      {pending && <p className="mt-2 text-xs text-ink-muted">Salvando...</p>}
    </form>
  )
}
