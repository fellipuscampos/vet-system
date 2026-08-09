"use server"

import { z } from "zod"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { reaisToCents } from "@/lib/money"
import { hojeISO, addDias } from "@/lib/dates"
import { calcularComissaoCents, clampPercentual } from "@/lib/fiado"
import { garantirFiadoNaoBloqueado, criarFiadoNaTransacao } from "@/lib/fiado-service"

const atendimentoSchema = z.object({
  agendamentoId: z.string().min(1),
  profissionalId: z.string().min(1, "Veterinário responsável é obrigatório"),
  // prontuário (conteúdo mínimo Res. CFMV 1.653/2025)
  motivoQueixa: z.string().trim().optional(),
  anamnese: z.string().trim().optional(),
  pesoKg: z.coerce.number().positive().optional(),
  temperaturaC: z.coerce.number().optional(),
  freqCardiaca: z.coerce.number().int().optional(),
  freqRespiratoria: z.coerce.number().int().optional(),
  mucosas: z.string().trim().optional(),
  escoreCorporal: z.string().trim().optional(),
  diagnostico: z.string().trim().optional(),
  planoTerapeutico: z.string().trim().optional(),
  procedimentos: z.string().trim().optional(),
  evolucao: z.string().trim().optional(),
  retornoRecomendado: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data de retorno inválida").optional(),
  observacoes: z.string().trim().optional(),
  // pagamento
  valor: z.string().min(1, "Valor é obrigatório"),
  formaPagamento: z.enum(["dinheiro", "pix", "cartao", "fiado"]),
  comissaoPercentual: z.string().optional(),
  // fiado
  entrada: z.string().optional(),
  nParcelas: z.coerce.number().int().min(1).max(12).default(1),
  primeiroVencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data de vencimento inválida").optional(),
})

export async function concluirAtendimento(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const raw = Object.fromEntries(formData)
  const parsed = atendimentoSchema.safeParse({
    ...raw,
    pesoKg: raw.pesoKg || undefined,
    temperaturaC: raw.temperaturaC || undefined,
    freqCardiaca: raw.freqCardiaca || undefined,
    freqRespiratoria: raw.freqRespiratoria || undefined,
    // inputs date vazios chegam como "" — normalizar pra undefined antes do regex
    retornoRecomendado: raw.retornoRecomendado || undefined,
    primeiroVencimento: raw.primeiroVencimento || undefined,
  })
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  const d = parsed.data

  const [ag, prof, clinica] = await Promise.all([
    prisma.agendamento.findFirst({
      where: { id: d.agendamentoId, clinicaId },
      include: { pet: { include: { tutor: true } }, servico: true },
    }),
    prisma.profissional.findFirst({ where: { id: d.profissionalId, clinicaId } }),
    prisma.clinica.findUniqueOrThrow({ where: { id: clinicaId } }),
  ])
  if (!ag) throw new Error("Agendamento não encontrado")
  if (ag.status !== "AGENDADO") throw new Error("Esse atendimento já foi fechado")
  if (!prof) throw new Error("Profissional não encontrado")

  const valorCents = reaisToCents(d.valor)
  if (valorCents <= 0) throw new Error("Valor precisa ser maior que zero")

  // checagem otimista fora da transação (falha rápido); reconferida com `tx`
  // dentro do $transaction abaixo, que é o que de fato fecha a corrida TOCTOU
  if (d.formaPagamento === "fiado") {
    await garantirFiadoNaoBloqueado(prisma, ag.pet.tutorId, clinicaId, clinica.limiteFiadoCents)
  }

  // prescrições (linhas dinâmicas)
  const meds = formData.getAll("medicamento").map(String)
  const doses = formData.getAll("dosagem").map(String)
  const vias = formData.getAll("via").map(String)
  const freqs = formData.getAll("frequencia").map(String)
  const durs = formData.getAll("duracao").map(String)

  // itens extras da venda (consulta + vacina + produto na mesma visita) —
  // cada item pode ou não gerar comissão (ex: produto vendido não comissiona,
  // procedimento extra do próprio vet comissiona)
  const itemNomes = formData.getAll("itemNome").map(String)
  const itemValores = formData.getAll("itemValor").map(String)
  const itemComissionaveis = formData.getAll("itemComissionavel").map(String)
  const itensExtras = itemNomes
    .map((nome, i) => ({
      descricao: nome.trim(),
      valorCents: reaisToCents(itemValores[i] ?? "0"),
      comissionavel: itemComissionaveis[i] !== "nao",
    }))
    .filter((item) => item.descricao && item.valorCents > 0)

  // vacinas aplicadas (linhas dinâmicas, registro clínico separado da cobrança)
  const vacinaNomes = formData.getAll("vacinaNome").map(String)
  const vacinaFabricantes = formData.getAll("vacinaFabricante").map(String)
  const vacinaLotes = formData.getAll("vacinaLote").map(String)
  const vacinaProximasDoses = formData.getAll("vacinaProximaDose").map(String)
  for (const data of vacinaProximasDoses) {
    if (data && !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
      throw new Error("Data de próxima dose inválida")
    }
  }

  const totalCents = valorCents + itensExtras.reduce((s, i) => s + i.valorCents, 0)
  const comissionavelCents =
    valorCents + itensExtras.filter((i) => i.comissionavel).reduce((s, i) => s + i.valorCents, 0)

  const entradaCents = d.formaPagamento === "fiado" ? reaisToCents(d.entrada ?? "0") : 0
  if (d.formaPagamento === "fiado" && (entradaCents < 0 || entradaCents >= totalCents)) {
    throw new Error("Entrada inválida: precisa ser de zero até menos que o valor total")
  }
  const percentual =
    d.comissaoPercentual && d.comissaoPercentual !== ""
      ? clampPercentual(d.comissaoPercentual)
      : (ag.servico.comissaoPercentualOverride ?? prof.comissaoPercentual)

  // tudo num transaction — ou fecha inteiro, ou nada
  await prisma.$transaction(async (tx) => {
    // fechar o agendamento PRIMEIRO, condicionado ao status — impede que duas
    // requisições concorrentes concluam o mesmo atendimento (a segunda vê count 0)
    const fechado = await tx.agendamento.updateMany({
      where: { id: ag.id, status: "AGENDADO" },
      data: { status: "CONCLUIDO" },
    })
    if (fechado.count === 0) throw new Error("Esse atendimento já foi fechado")

    const prontuario = await tx.prontuario.create({
      data: {
        clinicaId,
        agendamentoId: ag.id,
        petId: ag.petId,
        profissionalId: prof.id,
        data: ag.data,
        motivoQueixa: d.motivoQueixa,
        anamnese: d.anamnese,
        pesoKg: d.pesoKg,
        temperaturaC: d.temperaturaC,
        freqCardiaca: d.freqCardiaca,
        freqRespiratoria: d.freqRespiratoria,
        mucosas: d.mucosas,
        escoreCorporal: d.escoreCorporal,
        diagnostico: d.diagnostico,
        planoTerapeutico: d.planoTerapeutico,
        procedimentos: d.procedimentos,
        evolucao: d.evolucao,
        retornoRecomendado: d.retornoRecomendado || null,
        observacoes: d.observacoes,
      },
    })

    // vacinas aplicadas nesta visita (linhas dinâmicas) — registro estruturado
    // separado do "item extra" de cobrança: uma vacina pode ser cobrada como
    // item extra (valor na venda) E registrada aqui (carteira de vacinação),
    // ligadas pelo mesmo atendimento mas com propósitos diferentes.
    for (let i = 0; i < vacinaNomes.length; i++) {
      if (!vacinaNomes[i].trim()) continue
      await tx.vacinacao.create({
        data: {
          clinicaId,
          petId: ag.petId,
          prontuarioId: prontuario.id,
          nome: vacinaNomes[i].trim(),
          fabricante: vacinaFabricantes[i]?.trim() || null,
          lote: vacinaLotes[i]?.trim() || null,
          dataAplicacao: ag.data,
          proximaDose: vacinaProximasDoses[i]?.trim() || null,
        },
      })
    }

    for (let i = 0; i < meds.length; i++) {
      if (!meds[i].trim()) continue
      await tx.prescricao.create({
        data: {
          prontuarioId: prontuario.id,
          medicamento: meds[i].trim(),
          dosagem: doses[i]?.trim() || null,
          via: vias[i]?.trim() || null,
          frequencia: freqs[i]?.trim() || null,
          duracao: durs[i]?.trim() || null,
        },
      })
    }

    if (d.pesoKg) {
      await tx.pet.update({ where: { id: ag.petId }, data: { pesoKg: d.pesoKg } })
    }

    // receita principal — inclui itens extras (vacina, produto etc.) na mesma venda
    const descricaoReceita =
      itensExtras.length > 0
        ? `${ag.servico.nome} + ${itensExtras.length} ${itensExtras.length === 1 ? "item" : "itens"} — ${ag.pet.nome}`
        : `${ag.servico.nome} — ${ag.pet.nome}`
    const receita = await tx.receita.create({
      data: {
        clinicaId,
        agendamentoId: ag.id,
        tutorId: ag.pet.tutorId,
        descricao: descricaoReceita,
        valorCents: totalCents,
        formaPagamento: d.formaPagamento,
        origem: d.formaPagamento === "fiado" ? "FIADO" : "AVISTA",
        statusPagamento: d.formaPagamento === "fiado" ? "PENDENTE" : "PAGO",
      },
    })

    // breakdown de itens — pro relatório/impressão mostrar o que compôs a venda
    await tx.itemReceita.create({
      data: { receitaId: receita.id, descricao: ag.servico.nome, valorCents, comissionavel: true },
    })
    for (const item of itensExtras) {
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
    if (d.formaPagamento === "fiado") {
      await garantirFiadoNaoBloqueado(tx, ag.pet.tutorId, clinicaId, clinica.limiteFiadoCents)
      await criarFiadoNaTransacao(tx, {
        clinicaId,
        tutorId: ag.pet.tutorId,
        receitaId: receita.id,
        totalCents,
        entradaCents,
        entradaDescricao: `Entrada fiado — ${ag.servico.nome} (${ag.pet.nome})`,
        nParcelas: d.nParcelas,
        primeiroVencimento: d.primeiroVencimento || addDias(hojeISO(), 30),
      })
    }

    // comissão automática do vet (dor #1) — só sobre os itens comissionáveis
    const comissaoCents = calcularComissaoCents(comissionavelCents, percentual)
    if (comissaoCents > 0) {
      await tx.comissao.create({
        data: {
          clinicaId,
          profissionalId: prof.id,
          agendamentoId: ag.id,
          valorServicoCents: comissionavelCents,
          percentual,
          valorComissaoCents: comissaoCents,
        },
      })
    }

  })

  revalidatePath("/agenda")
  revalidatePath("/dashboard")
  revalidatePath("/fiado")
  revalidatePath("/comissoes")
  revalidatePath(`/pets/${ag.petId}`)
  redirect(`/agenda?dia=${ag.data}`)
}
