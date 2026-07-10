/** Lógica de negócio do fiado — pura, sem I/O, testável isoladamente.
 *
 * Dor #2 do nicho (ver PRD): parcelamento informal do tutor de baixa renda,
 * que hoje vive em caderno/WhatsApp.
 */

export interface ParcelaGerada {
  numero: number
  valorCents: number
  vencimento: string // YYYY-MM-DD
}

import { addDias } from "./dates"

/**
 * Divide o valor fiado em N parcelas mensais (30 em 30 dias).
 * A última parcela absorve a diferença de arredondamento — a soma
 * das parcelas é SEMPRE exatamente igual ao valor fiado.
 */
export function gerarParcelas(
  valorFiadoCents: number,
  nParcelas: number,
  primeiroVencimento: string
): ParcelaGerada[] {
  if (valorFiadoCents <= 0 || nParcelas < 1) return []
  const base = Math.floor(valorFiadoCents / nParcelas)
  const parcelas: ParcelaGerada[] = []
  for (let i = 0; i < nParcelas; i++) {
    const ultima = i === nParcelas - 1
    parcelas.push({
      numero: i + 1,
      valorCents: ultima ? valorFiadoCents - base * (nParcelas - 1) : base,
      vencimento: addDias(primeiroVencimento, 30 * i),
    })
  }
  return parcelas
}

/**
 * Regra de bloqueio de novo fiado (configurável por clínica):
 * bloqueia quando o tutor tem parcela ATRASADA e o saldo devedor total
 * está no limite ou acima dele. Atraso sozinho ou saldo alto sozinho não bloqueiam.
 */
export function fiadoBloqueado(params: {
  saldoPendenteCents: number
  temParcelaAtrasada: boolean
  limiteFiadoCents: number
}): boolean {
  return (
    params.temParcelaAtrasada &&
    params.saldoPendenteCents >= params.limiteFiadoCents
  )
}

/** Comissão do vet (dor #1): % sobre o valor do serviço, arredondado ao centavo. */
export function calcularComissaoCents(
  valorServicoCents: number,
  percentual: number
): number {
  if (percentual <= 0 || valorServicoCents <= 0) return 0
  return Math.round((valorServicoCents * percentual) / 100)
}

/** Clampa um percentual de comissão digitado (form) entre 0 e 100.
 * Entrada não-numérica vira 0 em vez de propagar NaN — sem isso, um
 * `parseFloat` inválido some silenciosamente comissão (NaN > 0 é false) ou
 * quebra a gravação no banco (bind de NaN no SQLite lança TypeError). */
export function clampPercentual(raw: string | number | null | undefined): number {
  const n = typeof raw === "number" ? raw : parseFloat(String(raw ?? ""))
  if (!Number.isFinite(n)) return 0
  return Math.min(100, Math.max(0, n))
}
