"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Pencil, Ban } from "lucide-react"
import { editarServico, desativarServico } from "@/actions/cadastros"
import { formatBRL } from "@/lib/money"
import { AcaoBtn, Btn, Campo, inputCls } from "@/components/ui"
import { Modal } from "@/components/modal"
import { ConfirmForm } from "@/components/confirm-form"

interface Servico {
  id: string
  nome: string
  precoCents: number
  duracaoMin: number
  ativo: boolean
  comissaoPercentualOverride: number | null
}

export function LinhaServico({ servico }: { servico: Servico }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <>
      <tr>
        <td className="px-3 py-2">{servico.nome}</td>
        <td className="px-3 py-2">{formatBRL(servico.precoCents)}</td>
        <td className="px-3 py-2">{servico.duracaoMin} min</td>
        <td className="flex flex-wrap items-center gap-1 px-3 py-2">
          <AcaoBtn tone="brand" icon={Pencil} onClick={() => setOpen(true)}>
            Editar
          </AcaoBtn>
          <ConfirmForm
            action={desativarServico}
            confirmMsg={`Desativar "${servico.nome}"? Ele para de aparecer pra novo agendamento/venda.`}
          >
            <input type="hidden" name="id" value={servico.id} />
            <AcaoBtn tone="perigo" icon={Ban} type="submit">
              Desativar
            </AcaoBtn>
          </ConfirmForm>
        </td>
      </tr>
      <Modal open={open} onClose={() => setOpen(false)} title="Editar serviço">
        <form
          action={(fd) =>
            startTransition(async () => {
              try {
                await editarServico(fd)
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
          <input type="hidden" name="id" value={servico.id} />
          <input type="hidden" name="ativo" value="on" />
          <Campo label="Nome">
            <input name="nome" defaultValue={servico.nome} required className={inputCls} />
          </Campo>
          <Campo label="Preço (R$)">
            <input
              type="number"
              step="0.01"
              name="preco"
              defaultValue={(servico.precoCents / 100).toFixed(2)}
              required
              className={inputCls}
            />
          </Campo>
          <Campo label="Duração (min)">
            <input type="number" name="duracaoMin" defaultValue={servico.duracaoMin} className={inputCls} />
          </Campo>
          <Campo label="Comissão específica (%) — em branco usa o padrão do vet">
            <input
              type="number"
              step="0.5"
              name="comissaoOverride"
              defaultValue={servico.comissaoPercentualOverride ?? ""}
              placeholder="padrão do vet"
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
