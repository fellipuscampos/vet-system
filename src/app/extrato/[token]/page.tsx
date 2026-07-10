import { notFound } from "next/navigation"
import { PawPrint, CircleDollarSign, Clock } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { formatBRL } from "@/lib/money"
import { formatBR, dataLocalISO } from "@/lib/dates"
import { CardNum, Tabela, Vazio } from "@/components/ui"

// Página pública (sem login) — link enviado pelo dono da clínica pro
// veterinário freelancer/rotativo conferir o próprio extrato de comissão sem
// precisar de conta. Token é imprevisível (cuid) e só expõe os dados de
// comissão desse profissional, nunca dados de outros vets ou financeiro geral
// da clínica.
export default async function ExtratoPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params

  const profissional = await prisma.profissional.findUnique({
    where: { extratoToken: token },
    include: {
      clinica: { select: { nome: true } },
      comissoes: {
        include: { agendamento: { include: { servico: true, pet: true } } },
        orderBy: { criadoEm: "desc" },
      },
    },
  })
  if (!profissional) notFound()

  const pendente = profissional.comissoes
    .filter((c) => c.statusPagamento === "PENDENTE")
    .reduce((s, c) => s + c.valorComissaoCents, 0)
  const pago = profissional.comissoes
    .filter((c) => c.statusPagamento === "PAGO")
    .reduce((s, c) => s + c.valorComissaoCents, 0)

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm">
          <PawPrint size={18} strokeWidth={2} />
        </span>
        <div>
          <p className="text-sm font-bold text-brand-800">{profissional.clinica.nome}</p>
          <p className="text-xs text-ink-muted">Extrato de comissão — {profissional.nome}</p>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CardNum icon={Clock} valor={formatBRL(pendente)} rotulo="a receber (pendente)" alerta={pendente > 0} />
        <CardNum icon={CircleDollarSign} valor={formatBRL(pago)} rotulo="já recebido" />
      </div>

      {profissional.comissoes.length === 0 ? (
        <Vazio>Nenhuma comissão registrada ainda.</Vazio>
      ) : (
        <Tabela cabecalho={["Data", "Referente a", "Valor serviço", "%", "Comissão", "Status"]}>
          {profissional.comissoes.map((c) => (
            <tr key={c.id}>
              <td className="px-3 py-2">{formatBR(dataLocalISO(c.criadoEm))}</td>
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
            </tr>
          ))}
        </Tabela>
      )}

      <p className="mt-6 text-center text-xs text-ink-muted">
        Extrato somente leitura — pra dúvidas, fale com a clínica.
      </p>
    </div>
  )
}
