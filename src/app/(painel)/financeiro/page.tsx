import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { formatBRL } from "@/lib/money"
import { formatBR, mesAtual, dataLocalISO } from "@/lib/dates"
import { criarDespesa } from "@/actions/financeiro"
import { Download } from "lucide-react"
import {
  CardNum, Tabela, Vazio, Btn, BtnLink, Campo, FormGrid, inputCls, PageHeader, Secao,
} from "@/components/ui"
import { Detalhes } from "@/components/detalhes"
import { AutoCloseForm } from "@/components/auto-close-form"

export default async function FinanceiroPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>
}) {
  const clinicaId = await requireClinicaId()
  const { mes: mesParam } = await searchParams
  const mes = mesParam || mesAtual()

  const inicio = new Date(`${mes}-01T00:00:00`)
  const [y, m] = mes.split("-").map(Number)
  const fim = new Date(y, m, 1) // primeiro dia do mês seguinte

  const [receitas, despesas] = await Promise.all([
    prisma.receita.findMany({
      where: { clinicaId, criadoEm: { gte: inicio, lt: fim } },
      orderBy: { criadoEm: "desc" },
    }),
    prisma.despesa.findMany({
      where: { clinicaId, criadoEm: { gte: inicio, lt: fim } },
      orderBy: { criadoEm: "desc" },
    }),
  ])

  const totalRecebido = receitas
    .filter((r) => r.statusPagamento === "PAGO")
    .reduce((s, r) => s + r.valorCents, 0)
  const totalAReceber = receitas
    .filter((r) => r.statusPagamento === "PENDENTE")
    .reduce((s, r) => s + r.valorCents, 0)
  const totalDespesas = despesas.reduce((s, d) => s + d.valorCents, 0)
  const saldo = totalRecebido - totalDespesas

  return (
    <>
      <PageHeader titulo="Financeiro" subtitulo="Receitas, despesas e saldo do mês">
        <BtnLink href={`/api/financeiro/export?mes=${mes}`} externo>
          <Download size={15} strokeWidth={2.25} />
          Exportar CSV
        </BtnLink>
      </PageHeader>

      <form method="get" className="mb-3 flex items-center gap-2">
        <input type="month" name="mes" defaultValue={mes} className={inputCls} />
        <Btn>Ver mês</Btn>
      </form>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CardNum valor={formatBRL(totalRecebido)} rotulo="recebido" />
        <CardNum valor={formatBRL(totalAReceber)} rotulo="a receber (fiado)" />
        <CardNum valor={formatBRL(totalDespesas)} rotulo="despesas" />
        <CardNum valor={formatBRL(saldo)} rotulo="saldo do mês" alerta={saldo < 0} />
      </div>

      <Detalhes resumo="+ Lançar despesa">
        <AutoCloseForm action={criarDespesa}>
          <FormGrid>
            <Campo label="Descrição*">
              <input name="nome" required className={inputCls} />
            </Campo>
            <Campo label="Valor (R$)*">
              <input type="number" step="0.01" name="valor" required className={inputCls} />
            </Campo>
            <Campo label="Status">
              <select name="statusPagamento" className={inputCls}>
                <option value="PAGO">pago</option>
                <option value="PENDENTE">pendente</option>
              </select>
            </Campo>
            <div>
              <Btn>Lançar</Btn>
            </div>
          </FormGrid>
        </AutoCloseForm>
      </Detalhes>

      <Secao titulo="Receitas">
        {receitas.length === 0 ? (
          <Vazio>Sem receitas no mês.</Vazio>
        ) : (
          <Tabela cabecalho={["Data", "Descrição", "Forma", "Origem", "Valor", "Status"]}>
            {receitas.map((r) => (
              <tr key={r.id}>
                <td className="px-3 py-2">{formatBR(dataLocalISO(r.criadoEm))}</td>
                <td className="px-3 py-2">{r.descricao}</td>
                <td className="px-3 py-2">{r.formaPagamento ?? "—"}</td>
                <td className="px-3 py-2 lowercase">{r.origem}</td>
                <td className="px-3 py-2">{formatBRL(r.valorCents)}</td>
                <td className="px-3 py-2 lowercase">{r.statusPagamento}</td>
              </tr>
            ))}
          </Tabela>
        )}
      </Secao>

      <Secao titulo="Despesas">
        {despesas.length === 0 ? (
          <Vazio>Sem despesas no mês.</Vazio>
        ) : (
          <Tabela cabecalho={["Data", "Descrição", "Valor", "Status"]}>
            {despesas.map((d) => (
              <tr key={d.id}>
                <td className="px-3 py-2">{formatBR(dataLocalISO(d.criadoEm))}</td>
                <td className="px-3 py-2">{d.nome}</td>
                <td className="px-3 py-2">{formatBRL(d.valorCents)}</td>
                <td className="px-3 py-2 lowercase">{d.statusPagamento}</td>
              </tr>
            ))}
          </Tabela>
        )}
      </Secao>
    </>
  )
}
