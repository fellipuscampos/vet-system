"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Pencil } from "lucide-react"
import { AcaoBtn, Btn } from "@/components/ui"
import { Modal } from "@/components/modal"

/** Edição em modal via server action — fecha e limpa erro ao salvar com
 * sucesso; sem isso, o form ficava "preso" aberto depois de salvar (o
 * revalidatePath atualiza os dados mas não reseta o estado local do client
 * component). */
export function ToggleEditar({
  view,
  editarCampos,
  action,
}: {
  view: React.ReactNode
  editarCampos: React.ReactNode
  action: (formData: FormData) => Promise<void>
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <div>
      {view}
      <AcaoBtn tone="brand" icon={Pencil} onClick={() => setOpen(true)}>
        Editar
      </AcaoBtn>
      <Modal open={open} onClose={() => setOpen(false)} title="Editar">
        {erro && (
          <p className="mb-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            {erro}
          </p>
        )}
        <form
          action={(fd) =>
            startTransition(async () => {
              try {
                await action(fd)
                setOpen(false)
                setErro(null)
                router.refresh()
              } catch (e) {
                setErro(e instanceof Error ? e.message : "Erro ao salvar")
              }
            })
          }
        >
          {editarCampos}
          <div className="mt-3 flex items-center gap-3">
            <Btn disabled={pending}>{pending ? "Salvando..." : "Salvar"}</Btn>
            <AcaoBtn tone="neutro" onClick={() => setOpen(false)}>
              Cancelar
            </AcaoBtn>
          </div>
        </form>
      </Modal>
    </div>
  )
}
