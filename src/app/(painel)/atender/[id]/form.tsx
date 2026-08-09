"use client"

import { useState, useTransition } from "react"
import { concluirAtendimento } from "@/actions/atendimento"
import { Btn, Campo, FormGrid, inputCls } from "@/components/ui"

interface Prof {
  id: string
  nome: string
  crmv: string | null
  comissaoPercentual: number
}

export function FormAtendimento({
  agendamentoId,
  precoServicoCents,
  comissaoServicoOverride,
  pesoAtual,
  profissionais,
  fiadoBloqueado,
}: {
  agendamentoId: string
  precoServicoCents: number
  comissaoServicoOverride: number | null
  pesoAtual: number | null
  profissionais: Prof[]
  fiadoBloqueado: boolean
}) {
  const [forma, setForma] = useState("dinheiro")
  const [nLinhas, setNLinhas] = useState(1)
  const [nItens, setNItens] = useState(0)
  const [nVacinas, setNVacinas] = useState(0)
  const [erro, setErro] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function onSubmit(formData: FormData) {
    setErro(null)
    startTransition(async () => {
      try {
        await concluirAtendimento(formData)
      } catch (e) {
        // redirect() do Next lança um erro especial que não é falha real
        if (e instanceof Error && e.message.includes("NEXT_REDIRECT")) throw e
        setErro(e instanceof Error ? e.message : "Erro ao concluir atendimento")
      }
    })
  }

  return (
    <form action={onSubmit}>
      <input type="hidden" name="agendamentoId" value={agendamentoId} />

      {erro && (
        <div className="mb-3 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
          {erro}
        </div>
      )}

      <h2 className="mb-2 mt-4 text-lg font-semibold">Prontuário</h2>
      <FormGrid>
        <Campo label="Veterinário responsável*">
          <select name="profissionalId" required className={inputCls}>
            {profissionais.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
                {p.crmv ? ` (CRMV ${p.crmv})` : ""} — comissão {p.comissaoPercentual}%
              </option>
            ))}
          </select>
        </Campo>
        <Campo label="Motivo/queixa">
          <input name="motivoQueixa" className={inputCls} />
        </Campo>
        <Campo label="Anamnese" full>
          <textarea name="anamnese" rows={2} className={inputCls} />
        </Campo>
        <Campo label="Peso (kg)">
          <input
            type="number"
            step="0.1"
            name="pesoKg"
            defaultValue={pesoAtual ?? ""}
            className={inputCls}
          />
        </Campo>
        <Campo label="Temperatura (°C)">
          <input type="number" step="0.1" name="temperaturaC" className={inputCls} />
        </Campo>
        <Campo label="FC (bpm)">
          <input type="number" name="freqCardiaca" className={inputCls} />
        </Campo>
        <Campo label="FR (rpm)">
          <input type="number" name="freqRespiratoria" className={inputCls} />
        </Campo>
        <Campo label="Mucosas">
          <input name="mucosas" placeholder="ex: normocoradas" className={inputCls} />
        </Campo>
        <Campo label="Escore corporal">
          <input name="escoreCorporal" placeholder="ex: 3/5" className={inputCls} />
        </Campo>
        <Campo label="Diagnóstico / hipótese" full>
          <textarea name="diagnostico" rows={2} className={inputCls} />
        </Campo>
        <Campo label="Plano terapêutico" full>
          <textarea name="planoTerapeutico" rows={2} className={inputCls} />
        </Campo>
        <Campo label="Procedimentos realizados" full>
          <textarea name="procedimentos" rows={2} className={inputCls} />
        </Campo>
        <Campo label="Evolução" full>
          <textarea name="evolucao" rows={2} className={inputCls} />
        </Campo>
        <Campo label="Retorno recomendado">
          <input type="date" name="retornoRecomendado" className={inputCls} />
        </Campo>
        <Campo label="Observações" full>
          <input name="observacoes" className={inputCls} />
        </Campo>
      </FormGrid>

      <h2 className="mb-2 mt-4 text-lg font-semibold">Prescrição</h2>
      {Array.from({ length: nLinhas }).map((_, i) => (
        <FormGrid key={i}>
          <Campo label="Medicamento">
            <input name="medicamento" className={inputCls} />
          </Campo>
          <Campo label="Dosagem">
            <input name="dosagem" placeholder="ex: 10mg/kg" className={inputCls} />
          </Campo>
          <Campo label="Via">
            <input name="via" placeholder="oral, SC..." className={inputCls} />
          </Campo>
          <Campo label="Frequência">
            <input name="frequencia" placeholder="12/12h" className={inputCls} />
          </Campo>
          <Campo label="Duração">
            <input name="duracao" placeholder="7 dias" className={inputCls} />
          </Campo>
        </FormGrid>
      ))}
      <button
        type="button"
        onClick={() => setNLinhas((n) => n + 1)}
        className="mt-2 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
      >
        + medicamento
      </button>

      <h2 className="mb-2 mt-4 text-lg font-semibold">Vacina aplicada (opcional)</h2>
      <p className="mb-2 text-xs text-ink-muted">
        Registro clínico separado da cobrança — pra cobrar a vacina, adicione ela
        também em &quot;Itens extras&quot; abaixo. Fabricante e lote ficam na carteira
        de vacinação do pet, e a próxima dose alimenta o lembrete do dashboard.
      </p>
      {Array.from({ length: nVacinas }).map((_, i) => (
        <FormGrid key={i}>
          <Campo label="Vacina">
            <input name="vacinaNome" placeholder="ex: V10, Antirrábica" className={inputCls} />
          </Campo>
          <Campo label="Fabricante">
            <input name="vacinaFabricante" className={inputCls} />
          </Campo>
          <Campo label="Lote">
            <input name="vacinaLote" className={inputCls} />
          </Campo>
          <Campo label="Próxima dose">
            <input type="date" name="vacinaProximaDose" className={inputCls} />
          </Campo>
        </FormGrid>
      ))}
      <button
        type="button"
        onClick={() => setNVacinas((n) => n + 1)}
        className="mt-2 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
      >
        + vacina
      </button>

      <h2 className="mb-2 mt-4 text-lg font-semibold">
        Itens extras (vacina, produto vendido junto, etc.)
      </h2>
      <p className="mb-2 text-xs text-ink-muted">
        Some ao valor da consulta abaixo. Marque &quot;gera comissão&quot; só se o
        item extra também deve entrar no cálculo da comissão do vet — produto
        vendido de balcão normalmente não gera.
      </p>
      {Array.from({ length: nItens }).map((_, i) => (
        <FormGrid key={i}>
          <Campo label="Descrição do item">
            <input name="itemNome" placeholder="ex: Vacina V10, Antipulgas..." className={inputCls} />
          </Campo>
          <Campo label="Valor (R$)">
            <input type="number" step="0.01" name="itemValor" className={inputCls} />
          </Campo>
          <Campo label="Gera comissão?">
            <select name="itemComissionavel" defaultValue="sim" className={inputCls}>
              <option value="sim">Sim</option>
              <option value="nao">Não</option>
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
        <Campo label="Valor da consulta (R$)">
          <input
            type="number"
            step="0.01"
            name="valor"
            defaultValue={(precoServicoCents / 100).toFixed(2)}
            required
            className={inputCls}
          />
        </Campo>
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
            <option value="fiado" disabled={fiadoBloqueado}>
              Fiado / parcelado{fiadoBloqueado ? " (bloqueado)" : ""}
            </option>
          </select>
        </Campo>
        <Campo label="Comissão do vet (%)">
          <input
            type="number"
            step="0.5"
            name="comissaoPercentual"
            placeholder={
              comissaoServicoOverride !== null
                ? `usa ${comissaoServicoOverride}% (regra deste serviço)`
                : "usa o % padrão do vet"
            }
            className={inputCls}
          />
        </Campo>
      </FormGrid>

      {forma === "fiado" && (
        <>
          <p className="mt-2 text-xs text-ink-muted">
            Entrada e parcelamento incidem sobre o total (consulta + itens extras acima).
          </p>
          <FormGrid>
            <Campo label="Entrada (R$)">
              <input type="number" step="0.01" name="entrada" defaultValue="0" className={inputCls} />
            </Campo>
            <Campo label="Nº de parcelas">
              <input
                type="number"
                name="nParcelas"
                defaultValue={1}
                min={1}
                max={12}
                className={inputCls}
              />
            </Campo>
            <Campo label="1º vencimento">
              <input type="date" name="primeiroVencimento" className={inputCls} />
            </Campo>
          </FormGrid>
          <p className="mt-1 text-xs text-ink-muted">
            As parcelas seguintes vencem a cada 30 dias. Cobrança por WhatsApp fica
            disponível na tela Fiado.
          </p>
        </>
      )}

      <div className="mt-5">
        <Btn variante="destaque" disabled={pending}>
          {pending ? "Salvando..." : "Concluir atendimento"}
        </Btn>
      </div>
    </form>
  )
}
