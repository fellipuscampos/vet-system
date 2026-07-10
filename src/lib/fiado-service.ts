/** Camada de I/O do fiado (Prisma) — separada de lib/fiado.ts (que é pura,
 * sem I/O, ver header lá) e de src/actions/*.ts (que são "use server" e não
 * deviam concentrar lógica reaproveitada por mais de uma action). Usado por
 * concluirAtendimento e criarVendaAvulsa, que criavam Fiado/parcela/entrada
 * com o mesmo código copiado — um já tinha corrigido um bug (corrida TOCTOU
 * no bloqueio) sem o outro ganhar a mesma correção até isso ser unificado. */

import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { hojeISO } from "@/lib/dates"
import { gerarParcelas, fiadoBloqueado } from "@/lib/fiado"

/** Saldo pendente + flag de atraso do tutor, pro bloqueio de fiado.
 * Aceita `tx` (client de dentro de um `$transaction`) pra permitir reconferir
 * o bloqueio de forma atômica com a criação do fiado — ver
 * `garantirFiadoNaoBloqueado`. */
export async function situacaoFiadoTutor(
  tutorId: string,
  clinicaId: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
) {
  const parcelas = await client.parcela.findMany({
    where: {
      status: "PENDENTE",
      fiado: { tutorId, clinicaId },
    },
    select: { valorCents: true, vencimento: true },
  })
  const hoje = hojeISO()
  return {
    saldoPendenteCents: parcelas.reduce((s, p) => s + p.valorCents, 0),
    temParcelaAtrasada: parcelas.some((p) => p.vencimento < hoje),
  }
}

/** Lança se o tutor estiver bloqueado pra novo fiado. Chamar duas vezes: uma
 * vez fora da transação (falha rápido, sem gastar a transação em requisição
 * claramente bloqueada) e de novo com `tx` logo antes de criar o Fiado — só a
 * segunda fecha a corrida TOCTOU entre duas vendas/atendimentos concorrentes
 * pro mesmo tutor (SQLite serializa transação de escrita, então a segunda
 * requisição concorrente vê o saldo já atualizado pela primeira). */
export async function garantirFiadoNaoBloqueado(
  client: Prisma.TransactionClient | typeof prisma,
  tutorId: string,
  clinicaId: string,
  limiteFiadoCents: number
): Promise<void> {
  const situacao = await situacaoFiadoTutor(tutorId, clinicaId, client)
  if (fiadoBloqueado({ ...situacao, limiteFiadoCents })) {
    throw new Error(
      "Fiado bloqueado: tutor com parcela atrasada e saldo acima do limite da clínica."
    )
  }
}

/** Cria o Fiado, a receita de entrada (se houver) e as parcelas — sempre
 * dentro do `tx` do caller, pra fazer parte da mesma transação atômica que
 * criou a Receita/ItemReceita da venda. */
export async function criarFiadoNaTransacao(
  tx: Prisma.TransactionClient,
  params: {
    clinicaId: string
    tutorId: string
    receitaId: string
    totalCents: number
    entradaCents: number
    entradaDescricao: string
    nParcelas: number
    primeiroVencimento: string
  }
): Promise<void> {
  const restanteCents = params.totalCents - params.entradaCents
  const fiado = await tx.fiado.create({
    data: {
      clinicaId: params.clinicaId,
      tutorId: params.tutorId,
      receitaId: params.receitaId,
      valorTotalCents: restanteCents,
    },
  })
  if (params.entradaCents > 0) {
    await tx.receita.create({
      data: {
        clinicaId: params.clinicaId,
        tutorId: params.tutorId,
        descricao: params.entradaDescricao,
        valorCents: params.entradaCents,
        formaPagamento: "dinheiro",
        origem: "AVISTA",
        statusPagamento: "PAGO",
      },
    })
  }
  const parcelas = gerarParcelas(restanteCents, params.nParcelas, params.primeiroVencimento)
  for (const p of parcelas) {
    await tx.parcela.create({
      data: {
        fiadoId: fiado.id,
        numero: p.numero,
        valorCents: p.valorCents,
        vencimento: p.vencimento,
      },
    })
  }
}
