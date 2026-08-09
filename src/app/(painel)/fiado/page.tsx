import { AlertTriangle, MessageCircle, Undo2, CheckCircle2 } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { auth, requireClinicaId } from "@/lib/auth"
import { formatBRL } from "@/lib/money"
import { hojeISO, formatBR } from "@/lib/dates"
import { waLink } from "@/lib/whatsapp"
import { baixarParcela, estornarParcela, marcarContato } from "@/actions/financeiro"
import { CardNum, Tabela, Vazio, BtnLink, AcaoBtn, Badge, inputCls, PageHeader, Secao } from "@/components/ui"
import { ConfirmForm } from "@/components/confirm-form"
import { RefreshForm } from "@/components/refresh-form"

export default async function FiadoPage() {
  const clinicaId = await requireClinicaId()
  const session = await auth()
  const hoje = hojeISO()

  const clinica = await prisma.clinica.findUniqueOrThrow({ where: { id: clinicaId } })

  const [parcelas, pagas] = await Promise.all([
    prisma.parcela.findMany({
      where: { status: "PENDENTE", fiado: { clinicaId } },
      include: {
        fiado: { include: { tutor: true, receita: true } },
      },
      orderBy: { vencimento: "asc" },
    }),
    prisma.parcela.findMany({
      where: { status: "PAGO", fiado: { clinicaId } },
      include: { fiado: { include: { tutor: true, receita: true } } },
      orderBy: { dataPagamento: "desc" },
      take: 20,
    }),
  ])

  const totalAberto = parcelas.reduce((s, p) => s + p.valorCents, 0)
  const totalAtrasado = parcelas
    .filter((p) => p.vencimento < hoje)
    .reduce((s, p) => s + p.valorCents, 0)

  // fila de cobrança: atrasada mais antiga primeiro, depois as em dia por
  // vencimento mais próximo — vira checklist de "quem cobrar hoje" em vez de
  // lista passiva
  const parcelasOrdenadas = [...parcelas].sort((a, b) => {
    const aAtrasada = a.vencimento < hoje
    const bAtrasada = b.vencimento < hoje
    if (aAtrasada !== bAtrasada) return aAtrasada ? -1 : 1
    return a.vencimento.localeCompare(b.vencimento)
  })

  return (
    <>
      <PageHeader titulo="Fiado" subtitulo="Parcelas em aberto e conta corrente dos tutores" />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CardNum valor={formatBRL(totalAberto)} rotulo="total em aberto" />
        <CardNum
          valor={formatBRL(totalAtrasado)}
          rotulo="atrasado"
          alerta={totalAtrasado > 0}
        />
      </div>

      {parcelas.length === 0 ? (
        <Vazio>Nenhuma parcela pendente.</Vazio>
      ) : (
        <Tabela cabecalho={["Vencimento", "Tutor", "Referente a", "Parcela", "Valor", ""]}>
          {parcelasOrdenadas.map((pa) => {
            const atrasada = pa.vencimento < hoje
            const contatadoHoje = pa.ultimoContatoEm === hoje
            const cobranca = waLink(
              pa.fiado.tutor.telefone,
              `Olá ${pa.fiado.tutor.nome}! Passando pra lembrar da parcela de ${formatBRL(pa.valorCents)} (${pa.fiado.receita.descricao}) com vencimento em ${formatBR(pa.vencimento)} — ${session?.clinica.nome ?? ""}.` +
                (clinica.pixChave
                  ? ` Pode pagar via PIX pra chave ${clinica.pixChave}.`
                  : "") +
                ` Obrigado!`
            )
            return (
              <tr key={pa.id} className={atrasada ? "bg-red-50" : ""}>
                <td className="px-3 py-2">
                  <span className="inline-flex items-center gap-1">
                    {formatBR(pa.vencimento)}
                    {atrasada && <AlertTriangle size={13} strokeWidth={2} className="text-red-600" />}
                  </span>
                </td>
                <td className="px-3 py-2">{pa.fiado.tutor.nome}</td>
                <td className="px-3 py-2">{pa.fiado.receita.descricao}</td>
                <td className="px-3 py-2">{pa.numero}</td>
                <td className="px-3 py-2">{formatBRL(pa.valorCents)}</td>
                <td className="flex flex-wrap items-center gap-2 px-3 py-2">
                  {contatadoHoje ? (
                    <Badge tone="brand">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 size={12} strokeWidth={2.5} /> Contatado hoje
                      </span>
                    </Badge>
                  ) : (
                    <RefreshForm action={marcarContato}>
                      <input type="hidden" name="parcelaId" value={pa.id} />
                      <AcaoBtn tone="neutro" icon={CheckCircle2} type="submit">
                        Marcar contato
                      </AcaoBtn>
                    </RefreshForm>
                  )}
                  {cobranca && (
                    <BtnLink href={cobranca} variante="wa" externo>
                      <MessageCircle size={14} strokeWidth={2} />
                      Cobrar
                    </BtnLink>
                  )}
                  <RefreshForm action={baixarParcela} className="inline-flex items-center gap-2">
                    <input type="hidden" name="parcelaId" value={pa.id} />
                    <select name="formaPagamento" className={inputCls}>
                      <option value="dinheiro">dinheiro</option>
                      <option value="pix">pix</option>
                      <option value="cartao">cartão</option>
                    </select>
                    <button
                      type="submit"
                      className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
                    >
                      Baixar
                    </button>
                  </RefreshForm>
                </td>
              </tr>
            )
          })}
        </Tabela>
      )}

      <Secao titulo="Últimas parcelas pagas">
        {pagas.length === 0 ? (
          <Vazio>Nenhuma parcela paga ainda.</Vazio>
        ) : (
          <Tabela cabecalho={["Pago em", "Tutor", "Referente a", "Parcela", "Valor", ""]}>
            {pagas.map((pa) => (
              <tr key={pa.id}>
                <td className="px-3 py-2">{formatBR(pa.dataPagamento)}</td>
                <td className="px-3 py-2">{pa.fiado.tutor.nome}</td>
                <td className="px-3 py-2">{pa.fiado.receita.descricao}</td>
                <td className="px-3 py-2">{pa.numero}</td>
                <td className="px-3 py-2">{formatBRL(pa.valorCents)}</td>
                <td className="flex flex-wrap items-center gap-2 px-3 py-2">
                  <BtnLink href={`/fiado/parcelas/${pa.id}/recibo`}>Recibo</BtnLink>
                  <ConfirmForm
                    action={estornarParcela}
                    confirmMsg={`Estornar a parcela ${pa.numero} de ${pa.fiado.tutor.nome}? Volta pra pendente e remove a receita gerada pela baixa.`}
                  >
                    <input type="hidden" name="parcelaId" value={pa.id} />
                    <AcaoBtn tone="perigo" icon={Undo2} type="submit">
                      estornar
                    </AcaoBtn>
                  </ConfirmForm>
                </td>
              </tr>
            ))}
          </Tabela>
        )}
      </Secao>
    </>
  )
}
