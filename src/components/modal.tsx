"use client"

import { createContext, useContext, useEffect, useRef, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"

const ModalCloseContext = createContext<() => void>(() => {})

const noopSubscribe = () => () => {}
/** true só depois de montar no cliente — sem setState em efeito (evita
 * cascading render): useSyncExternalStore já força o re-render pós-hidratação. */
function useMounted() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false)
}

/** Pra um form dentro do modal poder se fechar sozinho depois que a própria
 * server action resolve com sucesso (ver AutoCloseForm). */
export function useModalClose() {
  return useContext(ModalCloseContext)
}

/** Modal genérico sobre <dialog> nativo, montado via portal em document.body
 * pra poder ser disparado de dentro de <tr>/<td> sem violar o content model
 * da tabela (dialog dentro de tbody seria removido do lugar pelo parser HTML).
 * Só monta o conteúdo quando `open` é true — um <dialog> fechado só fica
 * escondido via display:none, então getByLabel/getByRole do Playwright (e
 * leitores de tela) ainda encontram campos como "Nome*" dentro dele, colidindo
 * com rótulos iguais em outro form da mesma página. */
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const mounted = useMounted()

  useEffect(() => {
    if (open) ref.current?.showModal()
    // depende de `mounted` também: no primeiro render o <dialog> ainda não
    // existe no DOM (só monta depois que mounted vira true), e o array de
    // deps `[open]` sozinho não muda entre os dois renders — sem `mounted`
    // aqui, showModal() nunca seria chamado quando `open` já nasce true.
  }, [open, mounted])

  if (!mounted || !open) return null

  return createPortal(
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className="m-auto w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-0 shadow-xl backdrop:bg-neutral-900/50"
    >
      <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="rounded-md p-1 text-ink-muted transition-colors hover:bg-neutral-100 hover:text-ink"
        >
          <X size={18} />
        </button>
      </div>
      <div className="px-5 py-4">
        <ModalCloseContext.Provider value={onClose}>{children}</ModalCloseContext.Provider>
      </div>
    </dialog>,
    document.body
  )
}
