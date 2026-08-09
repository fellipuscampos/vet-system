import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { formatBRL } from "@/lib/money"
import { formatBR, mesAtual, dataLocalISO } from "@/lib/dates"
import { pagarComissao, pagarComissoesProfissional } from "@/actions/financeiro"
import { Tabela, Vazio, Btn, inputCls, PageHeader, Secao } from "@/components/ui"
import { ConfirmForm } from "@/components/confirm-form"
import { RefreshForm } from "@/components/refresh-form"

export default async function ComissoesPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>
}) {
  const clinicaId = await requireClinicaId()
  const { mes: mesParam } = await searchParams
  const mes = mesParam || ""

  const inicio = mes ? new Date(`${mes}-01T00:00:00`) : undefined
  const fim = mes
    ? (() => {
        const [y, m] = mes.split("-").map(Number)
        return new Date(y, m, 1)
      })()
    : undefined

  const [comissoes, profissionais] = await Promise.all([
    prisma.comissao.findMany({
      where: {
        clinicaId,
        ...(inicio && fim ? { criadoEm: { gte: inicio, lt: fim } } : {}),
      },
      include: {
        profissional: true,
        agendamento: { include: { servico: true, pet: true } },
      },
      orderBy: [{ statusPagamento: "desc" }, { criadoEm: "desc" }],
    }),
    prisma.profissional.findMany({
      where: { clinicaId, ativo: true },
      include: {
        comissoes: { where: { statusPagamento: "PENDENTE" } },
      },
    }),
  ])

  const totalPeriodo = comissoes.reduce((s, c) => s + c.valorComissaoCents, 0)

  const pendentePorProf = profissionais
    .map((p) => ({
      id: p.id,
      nome: p.nome,
      totalCents: p.comissoes.reduce((s, c) => s + c.valorComissaoCents, 0),
    }))
    .filter((p) => p.totalCents > 0)
    .sort((a, b) => b.totalCents - a.totalCents)

  return (
    <>
      <PageHeader titulo="Comissões" subtitulo="Cálculo e pagamento por veterinário" />

      {pendentePorProf.length > 0 && (
        <Secao titulo="A pagar por veterinário">
          <Tabela cabecalho={["Veterinário", "Total pendente", ""]}>
            {pendentePorProf.map((p) => (
              <tr key={p.id}>
                <td className="px-3 py-2">{p.nome}</td>
                <td className="px-3 py-2">{formatBRL(p.totalCents)}</td>
                <td className="px-3 py-2">
                  <ConfirmForm
                    action={pagarComissoesProfissional}
                    confirmMsg={`Pagar ${formatBRL(p.totalCents)} em comissões pendentes de ${p.nome} de uma vez? Isso lança uma despesa no financeiro.`}
                  >
                    <input type="hidden" name="profissionalId" value={p.id} />
                    <Btn>Pagar tudo</Btn>
                  </ConfirmForm>
                </td>
              </tr>
            ))}
          </Tabela>
        </Secao>
      )}

      <h2 className="mb-2 mt-6 text-lg font-semibold">Histórico</h2>

      <form method="get" className="mb-3 flex items-center gap-2">
        <input type="month" name="mes" defaultValue={mes || mesAtual()} className={inputCls} />
        <Btn>Filtrar mês</Btn>
        {mes && (
          <Link href="/comissoes" className="text-xs text-ink-muted underline">
            limpar filtro
          </Link>
        )}
      </form>
      {mes && (
        <p className="mb-3 text-sm text-slate-600">
          Total do período: <strong>{formatBRL(totalPeriodo)}</strong> em {comissoes.length}{" "}
          comissão(ões)
        </p>
      )}

      {comissoes.length === 0 ? (
        <Vazio>
          {mes
            ? "Nenhuma comissão nesse período."
            : "Nenhuma comissão registrada ainda — elas são geradas automaticamente ao concluir atendimentos ou vendas avulsas."}
        </Vazio>
      ) : (
        <Tabela
          cabecalho={["Data", "Vet", "Referente a", "Valor serviço", "%", "Comissão", "Status", ""]}
        >
          {comissoes.map((c) => (
            <tr key={c.id}>
              <td className="px-3 py-2">{formatBR(dataLocalISO(c.criadoEm))}</td>
              <td className="px-3 py-2">{c.profissional.nome}</td>
              <td className="px-3 py-2">
                {c.agendamento
                  ? `${c.agendamento.servico.nome} — ${c.agendamento.pet.nome}`
                  : (c.descricaoOrigem ?? "Venda avulsa")}
              </td>
              <td className="px-3 py-2">{formatBRL(c.valorServicoCents)}</td>
              <td className="px-3 py-2">{c.percentual}%</td>
              <td className="px-3 py-2">{formatBRL(c.valorComissaoCents)}</td>
              <td className="px-3 py-2 lowercase">
                {c.statusPagamento}
                {c.dataPagamento ? ` (${formatBR(c.dataPagamento)})` : ""}
              </td>
              <td className="px-3 py-2">
                {c.statusPagamento === "PENDENTE" && (
                  <RefreshForm action={pagarComissao}>
                    <input type="hidden" name="comissaoId" value={c.id} />
                    <Btn>Pagar</Btn>
                  </RefreshForm>
                )}
              </td>
            </tr>
          ))}
        </Tabela>
      )}
    </>
  )
}
