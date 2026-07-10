"use server"

import { z } from "zod"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { reaisToCents } from "@/lib/money"
import { hojeISO } from "@/lib/dates"

// -------------------------------------------------------------------- fiado --

export async function baixarParcela(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const parcelaId = String(formData.get("parcelaId"))
  const formaPagamento = String(formData.get("formaPagamento") || "dinheiro")

  const parcela = await prisma.parcela.findFirst({
    where: { id: parcelaId, fiado: { clinicaId } },
    include: { fiado: { include: { receita: true } } },
  })
  if (!parcela) throw new Error("Parcela não encontrada")
  if (parcela.status === "PAGO") return

  await prisma.$transaction(async (tx) => {
    // update condicional ao status — duplo clique/requisições concorrentes:
    // a segunda vê count 0 e não duplica a receita
    const upd = await tx.parcela.updateMany({
      where: { id: parcelaId, status: "PENDENTE" },
      data: { status: "PAGO", dataPagamento: hojeISO(), formaPagamento },
    })
    if (upd.count === 0) return
    // entrada de caixa da parcela — guarda o id pra permitir estornar depois
    const receitaPagamento = await tx.receita.create({
      data: {
        clinicaId,
        tutorId: parcela.fiado.tutorId,
        descricao: `Parcela ${parcela.numero} — ${parcela.fiado.receita.descricao}`,
        valorCents: parcela.valorCents,
        formaPagamento,
        origem: "FIADO",
        statusPagamento: "PAGO",
      },
    })
    await tx.parcela.update({
      where: { id: parcelaId },
      data: { receitaPagamentoId: receitaPagamento.id },
    })
    // quita o fiado se não sobrou parcela pendente
    const pendentes = await tx.parcela.count({
      where: { fiadoId: parcela.fiadoId, status: "PENDENTE" },
    })
    if (pendentes === 0) {
      await tx.fiado.update({
        where: { id: parcela.fiadoId },
        data: { status: "QUITADO" },
      })
    }
  })

  revalidatePath("/fiado")
  revalidatePath("/financeiro")
  revalidatePath("/dashboard")
}

/** Registra que a recepção cobrou o tutor hoje — vira a fila de cobrança de
 * uma lista passiva em um checklist ("quem eu já cobrei hoje"). */
export async function marcarContato(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const parcelaId = String(formData.get("parcelaId"))
  const parcela = await prisma.parcela.findFirst({
    where: { id: parcelaId, fiado: { clinicaId } },
  })
  if (!parcela) throw new Error("Parcela não encontrada")
  await prisma.parcela.update({
    where: { id: parcelaId },
    data: { ultimoContatoEm: hojeISO() },
  })
  revalidatePath("/fiado")
}

export async function estornarParcela(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const parcelaId = String(formData.get("parcelaId"))

  const parcela = await prisma.parcela.findFirst({
    where: { id: parcelaId, fiado: { clinicaId } },
  })
  if (!parcela) throw new Error("Parcela não encontrada")
  if (parcela.status !== "PAGO") return

  await prisma.$transaction(async (tx) => {
    // condicional ao status — evita estornar duas vezes em requisições concorrentes
    const upd = await tx.parcela.updateMany({
      where: { id: parcelaId, status: "PAGO" },
      data: { status: "PENDENTE", dataPagamento: null, formaPagamento: null, receitaPagamentoId: null },
    })
    if (upd.count === 0) return
    if (parcela.receitaPagamentoId) {
      await tx.receita.delete({ where: { id: parcela.receitaPagamentoId } }).catch(() => {
        // já pode ter sido removida — não bloqueia o estorno da parcela
      })
    }
    // reabre o fiado se estava quitado
    await tx.fiado.updateMany({
      where: { id: parcela.fiadoId, status: "QUITADO" },
      data: { status: "ABERTO" },
    })
  })

  revalidatePath("/fiado")
  revalidatePath("/financeiro")
  revalidatePath("/dashboard")
}

// ---------------------------------------------------------------- comissões --

export async function pagarComissao(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const comissaoId = String(formData.get("comissaoId"))
  const c = await prisma.comissao.findFirst({
    where: { id: comissaoId, clinicaId, statusPagamento: "PENDENTE" },
  })
  if (!c) return
  await prisma.$transaction(async (tx) => {
    // condicional ao status — segunda requisição concorrente vê count 0 e não duplica a despesa
    const upd = await tx.comissao.updateMany({
      where: { id: comissaoId, clinicaId, statusPagamento: "PENDENTE" },
      data: { statusPagamento: "PAGO", dataPagamento: hojeISO() },
    })
    if (upd.count === 0) return
    const referencia = c.agendamentoId
      ? `atendimento ${c.agendamentoId.slice(-6)}`
      : (c.descricaoOrigem ?? "venda avulsa")
    await tx.despesa.create({
      data: {
        clinicaId,
        nome: `Comissão paga (${referencia})`,
        valorCents: c.valorComissaoCents,
        statusPagamento: "PAGO",
      },
    })
  })
  revalidatePath("/comissoes")
  revalidatePath("/financeiro")
}

export async function pagarComissoesProfissional(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const profissionalId = String(formData.get("profissionalId"))
  const prof = await prisma.profissional.findFirst({
    where: { id: profissionalId, clinicaId },
  })
  if (!prof) throw new Error("Profissional não encontrado")

  await prisma.$transaction(async (tx) => {
    // ler E atualizar dentro da mesma transação — o total da despesa
    // corresponde exatamente às comissões que ESTA transação quitou
    const pendentes = await tx.comissao.findMany({
      where: { profissionalId, clinicaId, statusPagamento: "PENDENTE" },
    })
    const totalCents = pendentes.reduce((s, c) => s + c.valorComissaoCents, 0)
    if (totalCents === 0) return

    const upd = await tx.comissao.updateMany({
      where: { profissionalId, clinicaId, statusPagamento: "PENDENTE" },
      data: { statusPagamento: "PAGO", dataPagamento: hojeISO() },
    })
    if (upd.count === 0) return
    await tx.despesa.create({
      data: {
        clinicaId,
        nome: `Comissões pagas — ${prof.nome} (${pendentes.length} atendimentos)`,
        valorCents: totalCents,
        statusPagamento: "PAGO",
      },
    })
  })
  revalidatePath("/comissoes")
  revalidatePath("/financeiro")
}

// ----------------------------------------------------------------- despesas --

const despesaSchema = z.object({
  nome: z.string().trim().min(1, "Descrição é obrigatória"),
  valor: z.string().min(1, "Valor é obrigatório"),
  statusPagamento: z.enum(["PAGO", "PENDENTE"]).default("PENDENTE"),
})

export async function criarDespesa(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const parsed = despesaSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  const valorCents = reaisToCents(parsed.data.valor)
  if (valorCents <= 0) throw new Error("Valor precisa ser maior que zero")
  await prisma.despesa.create({
    data: {
      clinicaId,
      nome: parsed.data.nome,
      valorCents,
      statusPagamento: parsed.data.statusPagamento,
    },
  })
  revalidatePath("/financeiro")
}
