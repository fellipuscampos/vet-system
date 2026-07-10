import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { mesAtual, dataLocalISO } from "@/lib/dates"

function centsParaReais(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",")
}

function csvCampo(v: string): string {
  return `"${v.replace(/"/g, '""')}"`
}

/** CSV do financeiro do mês pro contador — mesma query da tela /financeiro,
 * só exportada em vez de renderizada em tabela. */
export async function GET(req: NextRequest) {
  let clinicaId: string
  try {
    clinicaId = await requireClinicaId()
  } catch {
    return NextResponse.json({ erro: "Não autenticado" }, { status: 401 })
  }

  const mes = req.nextUrl.searchParams.get("mes") || mesAtual()
  if (!/^\d{4}-\d{2}$/.test(mes)) {
    return NextResponse.json({ erro: "Mês inválido" }, { status: 400 })
  }

  const inicio = new Date(`${mes}-01T00:00:00`)
  const [y, m] = mes.split("-").map(Number)
  const fim = new Date(y, m, 1)

  const [receitas, despesas] = await Promise.all([
    prisma.receita.findMany({
      where: { clinicaId, criadoEm: { gte: inicio, lt: fim } },
      orderBy: { criadoEm: "asc" },
    }),
    prisma.despesa.findMany({
      where: { clinicaId, criadoEm: { gte: inicio, lt: fim } },
      orderBy: { criadoEm: "asc" },
    }),
  ])

  const linhas = [
    ["Tipo", "Data", "Descrição", "Forma", "Origem/Status", "Valor (R$)"].map(csvCampo).join(";"),
    ...receitas.map((r) =>
      [
        "Receita",
        dataLocalISO(r.criadoEm),
        r.descricao,
        r.formaPagamento ?? "",
        `${r.origem} / ${r.statusPagamento}`,
        centsParaReais(r.valorCents),
      ]
        .map(csvCampo)
        .join(";")
    ),
    ...despesas.map((d) =>
      [
        "Despesa",
        dataLocalISO(d.criadoEm),
        d.nome,
        "",
        d.statusPagamento,
        centsParaReais(d.valorCents),
      ]
        .map(csvCampo)
        .join(";")
    ),
  ]
  // BOM UTF-8 pra Excel BR não corromper acentuação ao abrir o CSV
  const csv = "﻿" + linhas.join("\r\n")

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="financeiro-${mes}.csv"`,
    },
  })
}
