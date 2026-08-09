import {
  CalendarCheck,
  CircleDollarSign,
  Wallet,
  Percent,
  MessageCircle,
  CalendarPlus,
  ShoppingCart,
  UserPlus,
  CalendarDays,
  BellRing,
} from "lucide-react"
import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { requireClinicaId, auth } from "@/lib/auth"
import { formatBRL } from "@/lib/money"
import { hojeISO, formatBR, mesAtual, addDias, dataLocalISO } from "@/lib/dates"
import { waLink } from "@/lib/whatsapp"
import { mesclarLembretes } from "@/lib/lembretes"
import { CardNum, Tabela, Vazio, BtnLink, PageHeader, Secao, OnboardingChecklist } from "@/components/ui"

export default async function DashboardPage() {
  const clinicaId = await requireClinicaId()
  const session = await auth()
  const hoje = hojeISO()
  const limiteRetorno = addDias(hoje, 14)

  const [
    agendaHoje,
    parcelasPendentes,
    comissoesPendentes,
    receitasMes,
    retornosProximos,
    vacinasProximas,
    nServicos,
    nProfissionais,
    clinica,
  ] = await Promise.all([
      prisma.agendamento.findMany({
        where: { clinicaId, data: hoje, status: "AGENDADO" },
        include: {
          pet: { include: { tutor: true } },
          servico: true,
          profissional: true,
        },
        orderBy: { hora: "asc" },
      }),
      prisma.parcela.findMany({
        where: { status: "PENDENTE", fiado: { clinicaId } },
        select: { valorCents: true, vencimento: true },
      }),
      prisma.comissao.aggregate({
        where: { clinicaId, statusPagamento: "PENDENTE" },
        _sum: { valorComissaoCents: true },
      }),
      prisma.receita.findMany({
        where: { clinicaId, statusPagamento: "PAGO" },
        select: { valorCents: true, criadoEm: true },
      }),
      prisma.prontuario.findMany({
        where: {
          clinicaId,
          retornoRecomendado: { gte: hoje, lte: limiteRetorno },
        },
        include: { pet: { include: { tutor: true } } },
        orderBy: { retornoRecomendado: "asc" },
      }),
      prisma.vacinacao.findMany({
        where: {
          clinicaId,
          proximaDose: { gte: hoje, lte: limiteRetorno },
        },
        include: { pet: { include: { tutor: true } } },
        orderBy: { proximaDose: "asc" },
      }),
      prisma.servico.count({ where: { clinicaId, ativo: true } }),
      prisma.profissional.count({ where: { clinicaId, ativo: true } }),
      prisma.clinica.findUniqueOrThrow({ where: { id: clinicaId }, select: { pixChave: true } }),
    ])

  const lembretes = mesclarLembretes([
    ...retornosProximos.map((pr) => ({
      tipo: "retorno" as const,
      data: pr.retornoRecomendado!,
      petId: pr.petId,
      petNome: pr.pet.nome,
      tutorNome: pr.pet.tutor.nome,
      tutorTelefone: pr.pet.tutor.telefone,
    })),
    ...vacinasProximas.map((v) => ({
      tipo: "vacina" as const,
      data: v.proximaDose!,
      petId: v.petId,
      petNome: v.pet.nome,
      tutorNome: v.pet.tutor.nome,
      tutorTelefone: v.pet.tutor.telefone,
      detalhe: v.nome,
    })),
  ])

  const fiadoAberto = parcelasPendentes.reduce((s, p) => s + p.valorCents, 0)
  const nAtrasadas = parcelasPendentes.filter((p) => p.vencimento < hoje).length
  const mes = mesAtual()
  const receitaMes = receitasMes
    .filter((r) => dataLocalISO(r.criadoEm).slice(0, 7) === mes)
    .reduce((s, r) => s + r.valorCents, 0)

  return (
    <>
      <OnboardingChecklist
        passos={[
          { label: "Cadastrar ao menos 1 serviço", done: nServicos > 0, href: "/servicos" },
          { label: "Cadastrar ao menos 1 veterinário", done: nProfissionais > 0, href: "/profissionais" },
          { label: "Configurar chave PIX pra cobrança", done: !!clinica.pixChave, href: "/config" },
        ]}
      />

      <PageHeader titulo={`Hoje, ${formatBR(hoje)}`} subtitulo="Resumo do dia da clínica">
        <BtnLink href="/agenda">
          <CalendarPlus size={15} strokeWidth={2.25} />
          Nova consulta
        </BtnLink>
        <BtnLink href="/venda-avulsa">
          <ShoppingCart size={15} strokeWidth={2.25} />
          Venda avulsa
        </BtnLink>
        <BtnLink href="/tutores">
          <UserPlus size={15} strokeWidth={2.25} />
          Novo tutor
        </BtnLink>
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CardNum icon={CalendarCheck} valor={agendaHoje.length} rotulo="consultas hoje" />
        <CardNum icon={CircleDollarSign} valor={formatBRL(receitaMes)} rotulo="recebido no mês" />
        <CardNum
          icon={Wallet}
          valor={formatBRL(fiadoAberto)}
          rotulo="fiado em aberto"
          alerta={nAtrasadas > 0}
          extra={nAtrasadas > 0 ? `${nAtrasadas} parcela(s) atrasada(s)` : undefined}
        />
        <CardNum
          icon={Percent}
          valor={formatBRL(comissoesPendentes._sum.valorComissaoCents ?? 0)}
          rotulo="comissões a pagar"
        />
      </div>

      <Secao titulo="Agenda de hoje" icon={CalendarDays}>
        {agendaHoje.length === 0 ? (
          <Vazio>
            Nenhuma consulta agendada pra hoje.{" "}
            <Link href="/agenda" className="text-brand-600 underline">
              Ir pra agenda
            </Link>
          </Vazio>
        ) : (
          <Tabela cabecalho={["Hora", "Pet", "Tutor", "Serviço", "Vet", ""]}>
            {agendaHoje.map((a) => (
              <tr key={a.id}>
                <td className="px-3 py-2">{a.hora}</td>
                <td className="px-3 py-2">{a.pet.nome}</td>
                <td className="px-3 py-2">{a.pet.tutor.nome}</td>
                <td className="px-3 py-2">
                  {a.servico.nome} ({formatBRL(a.servico.precoCents)})
                </td>
                <td className="px-3 py-2">{a.profissional?.nome ?? "—"}</td>
                <td className="px-3 py-2">
                  <BtnLink href={`/atender/${a.id}`}>Atender</BtnLink>
                </td>
              </tr>
            ))}
          </Tabela>
        )}
      </Secao>

      <Secao titulo="Retornos/vacinas próximos (14 dias)" icon={BellRing}>
        {lembretes.length === 0 ? (
          <Vazio>Nenhum retorno ou vacina prevista nos próximos 14 dias.</Vazio>
        ) : (
          <Tabela cabecalho={["Data", "Pet", "Tutor", "Motivo", ""]}>
            {lembretes.map((l) => {
              const motivo = l.tipo === "vacina" ? `Vacina: ${l.detalhe}` : "Retorno"
              const mensagem =
                l.tipo === "vacina"
                  ? `Olá ${l.tutorNome}! Passando pra lembrar da próxima dose (${l.detalhe}) de ${l.petNome} prevista pra ${formatBR(l.data)} — ${session?.clinica.nome ?? ""}.`
                  : `Olá ${l.tutorNome}! Passando pra lembrar do retorno de ${l.petNome} recomendado pra ${formatBR(l.data)} — ${session?.clinica.nome ?? ""}.`
              const lembrete = waLink(l.tutorTelefone, mensagem)
              return (
                <tr key={`${l.tipo}-${l.petId}-${l.data}`}>
                  <td className="px-3 py-2">{formatBR(l.data)}</td>
                  <td className="px-3 py-2">{l.petNome}</td>
                  <td className="px-3 py-2">{l.tutorNome}</td>
                  <td className="px-3 py-2">{motivo}</td>
                  <td className="px-3 py-2">
                    {lembrete && (
                      <BtnLink href={lembrete} variante="wa" externo>
                        <MessageCircle size={14} strokeWidth={2} />
                        Lembrar
                      </BtnLink>
                    )}
                  </td>
                </tr>
              )
            })}
          </Tabela>
        )}
      </Secao>
    </>
  )
}
