"use client"

import { useState, useTransition } from "react"
import { criarVendaAvulsa } from "@/actions/venda-avulsa"
import { Btn, Campo, FormGrid, inputCls } from "@/components/ui"

interface Tutor {
  id: string
  nome: string
}
interface Prof {
  id: string
  nome: string
  comissaoPercentual: number
}

export function FormVendaAvulsa({
  tutores,
  profissionais,
}: {
  tutores: Tutor[]
  profissionais: Prof[]
}) {
  const [nItens, setNItens] = useState(1)
  const [forma, setForma] = useState("dinheiro")
  const [erro, setErro] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function onSubmit(formData: FormData) {
    setErro(null)
    startTransition(async () => {
      try {
        await criarVendaAvulsa(formData)
      } catch (e) {
        if (e instanceof Error && e.message.includes("NEXT_REDIRECT")) throw e
        setErro(e instanceof Error ? e.message : "Erro ao registrar venda")
      }
    })
  }

  return (
    <form action={onSubmit}>
      {erro && (
        <div className="mb-3 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
          {erro}
        </div>
      )}

      <FormGrid>
        <Campo label="Tutor*">
          <select name="tutorId" required className={inputCls}>
            <option value="">Selecione...</option>
            {tutores.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo label="Profissional (opcional, gera comissão)">
          <select name="profissionalId" className={inputCls}>
            <option value="">Nenhum</option>
            {profissionais.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome} — comissão padrão {p.comissaoPercentual}%
              </option>
            ))}
          </select>
        </Campo>
        <Campo label="Comissão (%) — se diferente do padrão">
          <input type="number" step="0.5" name="comissaoPercentual" className={inputCls} />
        </Campo>
      </FormGrid>

      <h2 className="mb-2 mt-4 text-lg font-semibold">Itens vendidos</h2>
      {Array.from({ length: nItens }).map((_, i) => (
        <FormGrid key={i}>
          <Campo label="Descrição*">
            <input name="itemNome" placeholder="ex: Ração 10kg, Banho e tosa..." className={inputCls} />
          </Campo>
          <Campo label="Valor (R$)*">
            <input type="number" step="0.01" name="itemValor" className={inputCls} />
          </Campo>
          <Campo label="Gera comissão?">
            <select name="itemComissionavel" defaultValue="nao" className={inputCls}>
              <option value="nao">Não</option>
              <option value="sim">Sim</option>
            </select>
          </Campo>
        </FormGrid>
      ))}
      <button
        type="button"
        onClick={() => setNItens((n) => n + 1)}
        className="mt-2 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
      >
        + item
      </button>

      <h2 className="mb-2 mt-4 text-lg font-semibold">Pagamento</h2>
      <FormGrid>
        <Campo label="Forma de pagamento*">
          <select
            name="formaPagamento"
            required
            value={forma}
            onChange={(e) => setForma(e.target.value)}
            className={inputCls}
          >
            <option value="dinheiro">Dinheiro</option>
            <option value="pix">PIX</option>
            <option value="cartao">Cartão</option>
            <option value="fiado">Fiado / parcelado</option>
          </select>
        </Campo>
      </FormGrid>

      {forma === "fiado" && (
        <FormGrid>
          <Campo label="Entrada (R$)">
            <input type="number" step="0.01" name="entrada" defaultValue="0" className={inputCls} />
          </Campo>
          <Campo label="Nº de parcelas">
            <input type="number" name="nParcelas" defaultValue={1} min={1} max={12} className={inputCls} />
          </Campo>
          <Campo label="1º vencimento">
            <input type="date" name="primeiroVencimento" className={inputCls} />
          </Campo>
        </FormGrid>
      )}

      <div className="mt-5">
        <Btn variante="destaque" disabled={pending}>
          {pending ? "Salvando..." : "Registrar venda"}
        </Btn>
      </div>
    </form>
  )
}
