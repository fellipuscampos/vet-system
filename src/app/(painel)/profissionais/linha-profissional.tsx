"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Pencil, Copy, Check } from "lucide-react"
import { editarProfissional } from "@/actions/cadastros"
import { formatBRL } from "@/lib/money"
import { AcaoBtn, Btn, Campo, inputCls } from "@/components/ui"
import { Modal } from "@/components/modal"

interface Profissional {
  id: string
  nome: string
  crmv: string | null
  telefone: string | null
  comissaoPercentual: number
  comissaoPendenteCents: number
  extratoToken: string
}

export function LinhaProfissional({ profissional: p }: { profissional: Profissional }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  async function copiarLink() {
    const url = `${window.location.origin}/extrato/${p.extratoToken}`
    await navigator.clipboard.writeText(url)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  return (
    <>
      <tr>
        <td className="px-3 py-2">{p.nome}</td>
        <td className="px-3 py-2">{p.crmv ?? "—"}</td>
        <td className="px-3 py-2">{p.comissaoPercentual}%</td>
        <td className="px-3 py-2">{formatBRL(p.comissaoPendenteCents)}</td>
        <td className="flex flex-wrap items-center gap-1 px-3 py-2">
          <AcaoBtn tone="brand" icon={Pencil} onClick={() => setOpen(true)}>
            Editar
          </AcaoBtn>
          <AcaoBtn tone={copiado ? "brand" : "neutro"} icon={copiado ? Check : Copy} onClick={copiarLink}>
            {copiado ? "Copiado!" : "Link do extrato"}
          </AcaoBtn>
        </td>
      </tr>
      <Modal open={open} onClose={() => setOpen(false)} title="Editar veterinário">
        <form
          action={(fd) =>
            startTransition(async () => {
              try {
                await editarProfissional(fd)
                setOpen(false)
                setErro(null)
                router.refresh()
              } catch (e) {
                setErro(e instanceof Error ? e.message : "Erro ao salvar")
              }
            })
          }
          className="flex flex-col gap-3"
        >
          {erro && (
            <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              {erro}
            </p>
          )}
          <input type="hidden" name="id" value={p.id} />
          <input type="hidden" name="ativo" value="on" />
          <Campo label="Nome">
            <input name="nome" defaultValue={p.nome} required className={inputCls} />
          </Campo>
          <Campo label="CRMV">
            <input name="crmv" defaultValue={p.crmv ?? ""} className={inputCls} />
          </Campo>
          <Campo label="Telefone">
            <input name="telefone" defaultValue={p.telefone ?? ""} className={inputCls} />
          </Campo>
          <Campo label="Comissão padrão (%)">
            <input
              type="number"
              step="0.5"
              name="comissaoPercentual"
              defaultValue={p.comissaoPercentual}
              className={inputCls}
            />
          </Campo>
          <div className="mt-1 flex items-center gap-3">
            <Btn disabled={pending}>{pending ? "Salvando..." : "Salvar"}</Btn>
            <AcaoBtn tone="neutro" onClick={() => setOpen(false)}>
              Cancelar
            </AcaoBtn>
          </div>
        </form>
      </Modal>
    </>
  )
}
