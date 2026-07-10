"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import { Modal } from "./modal"

/** Trigger + modal pros formulários de criação ("+ Novo X"). `aberto` controla
 * abertura automática (ex: lista vazia) — quando o prop muda pra false depois
 * de uma revalidação (registro criado), o modal fecha sozinho. */
export function Detalhes({
  resumo,
  children,
  aberto = false,
}: {
  resumo: string
  children: React.ReactNode
  aberto?: boolean
}) {
  const [open, setOpen] = useState(aberto)
  // sincroniza `open` com `aberto` durante a renderização (em vez de um
  // efeito) — evita o cascading render de chamar setState dentro de useEffect
  const [prevAberto, setPrevAberto] = useState(aberto)
  if (aberto !== prevAberto) {
    setPrevAberto(aberto)
    setOpen(aberto)
  }

  const titulo = resumo.replace(/^\+\s*/, "")

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-4 inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700 transition-colors hover:bg-brand-100"
      >
        <Plus size={15} strokeWidth={2.5} />
        {titulo}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={titulo}>
        {children}
      </Modal>
    </>
  )
}
