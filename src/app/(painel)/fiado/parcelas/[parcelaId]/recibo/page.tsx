import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requireClinicaId, auth } from "@/lib/auth"
import { formatBRL } from "@/lib/money"
import { formatBR } from "@/lib/dates"
import { BotaoImprimir } from "@/components/botao-imprimir"

export default async function ReciboParcelaPage({
  params,
}: {
  params: Promise<{ parcelaId: string }>
}) {
  const clinicaId = await requireClinicaId()
  const session = await auth()
  const { parcelaId } = await params

  const parcela = await prisma.parcela.findFirst({
    where: { id: parcelaId, fiado: { clinicaId }, status: "PAGO" },
    include: { fiado: { include: { tutor: true, receita: true } } },
  })
  if (!parcela) notFound()

  return (
    <div className="mx-auto max-w-md bg-white p-6 text-sm print:p-0">
      <div className="mb-4 flex items-start justify-between border-b border-slate-300 pb-3">
        <div>
          <h1 className="text-xl font-bold">{session?.clinica.nome}</h1>
          <p className="text-slate-500">Recibo de pagamento</p>
        </div>
        <BotaoImprimir />
      </div>

      <p className="mb-1"><b>Recebi de:</b> {parcela.fiado.tutor.nome}</p>
      <p className="mb-1"><b>Referente a:</b> {parcela.fiado.receita.descricao}</p>
      <p className="mb-1"><b>Parcela:</b> {parcela.numero}</p>
      <p className="mb-1"><b>Valor:</b> {formatBRL(parcela.valorCents)}</p>
      <p className="mb-1"><b>Forma de pagamento:</b> {parcela.formaPagamento ?? "—"}</p>
      <p className="mb-4"><b>Data do pagamento:</b> {formatBR(parcela.dataPagamento)}</p>

      <div className="mt-16 border-t border-slate-300 pt-2 text-center text-xs text-slate-400">
        Assinatura / carimbo da clínica
      </div>
    </div>
  )
}
