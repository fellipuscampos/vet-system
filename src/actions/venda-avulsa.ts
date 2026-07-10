"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { reaisToCents } from "@/lib/money"
import { hojeISO, addDias } from "@/lib/dates"
import { calcularComissaoCents, clampPercentual } from "@/lib/fiado"
import { garantirFiadoNaoBloqueado, criarFiadoNaTransacao } from "@/lib/fiado-service"

/** Venda de balcão (produto/serviço sem consulta agendada) — ex: tutor compra
 * ração ou faz banho e tosa avulso. Reaproveita a mesma lógica de fiado e
 * comissão do atendimento, mas sem prontuário nem agendamento. */
export async function criarVendaAvulsa(formData: FormData) {
  const clinicaId = await requireClinicaId()

  const tutorId = String(formData.get("tutorId") || "")
  if (!tutorId) throw new Error("Escolha um tutor")
  const [tutor, clinica] = await Promise.all([
    prisma.tutor.findFirst({ where: { id: tutorId, clinicaId } }),
    prisma.clinica.findUniqueOrThrow({ where: { id: clinicaId } }),
  ])
  if (!tutor) throw new Error("Tutor não encontrado")

  const itemNomes = formData.getAll("itemNome").map(String)
  const itemValores = formData.getAll("itemValor").map(String)
  const itemComissionaveis = formData.getAll("itemComissionavel").map(String)
  const itens = itemNomes
    .map((nome, i) => ({
      descricao: nome.trim(),
      valorCents: reaisToCents(itemValores[i] ?? "0"),
      comissionavel: itemComissionaveis[i] !== "nao",
    }))
    .filter((item) => item.descricao && item.valorCents > 0)
  if (itens.length === 0) throw new Error("Adicione pelo menos um item com descrição e valor")

  const totalCents = itens.reduce((s, i) => s + i.valorCents, 0)
  const comissionavelCents = itens.filter((i) => i.comissionavel).reduce((s, i) => s + i.valorCents, 0)

  const formaPagamento = String(formData.get("formaPagamento") || "dinheiro")
  if (!["dinheiro", "pix", "cartao", "fiado"].includes(formaPagamento)) {
    throw new Error("Forma de pagamento inválida")
  }

  const profissionalId = String(formData.get("profissionalId") || "")
  const comissaoPercentualRaw = String(formData.get("comissaoPercentual") || "")

  const entradaCents = formaPagamento === "fiado" ? reaisToCents(String(formData.get("entrada") || "0")) : 0
  if (formaPagamento === "fiado" && (entradaCents < 0 || entradaCents >= totalCents)) {
    throw new Error("Entrada inválida: precisa ser de zero até menos que o valor total")
  }
  // checagem otimista fora da transação (falha rápido); reconferida com `tx`
  // dentro do $transaction abaixo, que é o que de fato fecha a corrida TOCTOU
  if (formaPagamento === "fiado") {
    await garantirFiadoNaoBloqueado(prisma, tutorId, clinicaId, clinica.limiteFiadoCents)
  }

  const nParcelas = Math.min(12, Math.max(1, parseInt(String(formData.get("nParcelas") || "1"), 10) || 1))
  const primeiroVencimento = String(formData.get("primeiroVencimento") || "") || addDias(hojeISO(), 30)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(primeiroVencimento)) throw new Error("Data de vencimento inválida")

  const descricao =
    itens.length === 1
      ? `${itens[0].descricao} — ${tutor.nome} (balcão)`
      : `Venda avulsa (${itens.length} itens) — ${tutor.nome}`

  await prisma.$transaction(async (tx) => {
    const receita = await tx.receita.create({
      data: {
        clinicaId,
        tutorId,
        descricao,
        valorCents: totalCents,
        formaPagamento,
        origem: formaPagamento === "fiado" ? "FIADO" : "AVISTA",
        statusPagamento: formaPagamento === "fiado" ? "PENDENTE" : "PAGO",
      },
    })

    for (const item of itens) {
      await tx.itemReceita.create({
        data: {
          receitaId: receita.id,
          descricao: item.descricao,
          valorCents: item.valorCents,
          comissionavel: item.comissionavel,
        },
      })
    }

    // fiado + parcelas — reconfere o bloqueio com `tx` (fecha a corrida TOCTOU
    // do check otimista acima, ver comentário em garantirFiadoNaoBloqueado)
    if (formaPagamento === "fiado") {
      await garantirFiadoNaoBloqueado(tx, tutorId, clinicaId, clinica.limiteFiadoCents)
      await criarFiadoNaTransacao(tx, {
        clinicaId,
        tutorId,
        receitaId: receita.id,
        totalCents,
        entradaCents,
        entradaDescricao: `Entrada — ${descricao}`,
        nParcelas,
        primeiroVencimento,
      })
    }

    // comissão opcional (ex: banho e tosa feito por um profissional específico)
    if (profissionalId) {
      const prof = await tx.profissional.findFirst({ where: { id: profissionalId, clinicaId } })
      if (!prof) throw new Error("Profissional não encontrado")
      const percentual =
        comissaoPercentualRaw !== "" ? clampPercentual(comissaoPercentualRaw) : prof.comissaoPercentual
      const comissaoCents = calcularComissaoCents(comissionavelCents, percentual)
      if (comissaoCents > 0) {
        await tx.comissao.create({
          data: {
            clinicaId,
            profissionalId: prof.id,
            origemVendaAvulsa: true,
            descricaoOrigem: descricao,
            valorServicoCents: comissionavelCents,
            percentual,
            valorComissaoCents: comissaoCents,
          },
        })
      }
    }
  })

  revalidatePath("/financeiro")
  revalidatePath("/fiado")
  revalidatePath("/comissoes")
  revalidatePath("/dashboard")
  redirect("/venda-avulsa?ok=1")
}
