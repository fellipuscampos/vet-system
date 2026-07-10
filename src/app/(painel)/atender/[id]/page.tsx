import { notFound, redirect } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, AlertTriangle } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { formatBRL } from "@/lib/money"
import { situacaoFiadoTutor } from "@/lib/fiado-service"
import { fiadoBloqueado } from "@/lib/fiado"
import { FormAtendimento } from "./form"

export default async function AtenderPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const clinicaId = await requireClinicaId()
  const { id } = await params

  const ag = await prisma.agendamento.findFirst({
    where: { id, clinicaId },
    include: { pet: { include: { tutor: true } }, servico: true },
  })
  if (!ag) notFound()
  if (ag.status !== "AGENDADO") redirect(`/agenda?dia=${ag.data}`)

  const [profs, clinica, situacao] = await Promise.all([
    prisma.profissional.findMany({
      where: { clinicaId, ativo: true },
      orderBy: { nome: "asc" },
    }),
    prisma.clinica.findUniqueOrThrow({ where: { id: clinicaId } }),
    situacaoFiadoTutor(ag.pet.tutorId, clinicaId),
  ])
  const bloqueado = fiadoBloqueado({
    ...situacao,
    limiteFiadoCents: clinica.limiteFiadoCents,
  })

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={`/agenda?dia=${ag.data}`} className="inline-flex items-center gap-1 text-brand-600 hover:underline">
          <ArrowLeft size={14} strokeWidth={2} /> Agenda
        </Link>
      </p>
      <h1 className="text-2xl font-bold">Atendimento — {ag.pet.nome}</h1>
      <p className="mb-2 text-sm text-ink-muted">
        {ag.servico.nome} ({formatBRL(ag.servico.precoCents)}) · Tutor:{" "}
        {ag.pet.tutor.nome}
        {ag.pet.pesoKg ? ` · último peso ${ag.pet.pesoKg} kg` : ""}
      </p>
      {ag.pet.alergiasObs && (
        <div className="mb-3 flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
          <AlertTriangle size={15} strokeWidth={2} className="shrink-0" /> {ag.pet.alergiasObs}
        </div>
      )}
      {situacao.saldoPendenteCents > 0 && (
        <div
          className={`mb-3 rounded-lg border px-4 py-2 text-sm ${
            bloqueado
              ? "border-red-300 bg-red-50 text-red-700"
              : "border-amber-300 bg-amber-50 text-amber-800"
          }`}
        >
          Tutor tem {formatBRL(situacao.saldoPendenteCents)} pendente em fiado.
          {bloqueado && (
            <>
              {" "}
              <strong>Novo fiado bloqueado</strong> (parcela atrasada + saldo
              acima do limite de {formatBRL(clinica.limiteFiadoCents)}).
            </>
          )}
        </div>
      )}

      <FormAtendimento
        agendamentoId={ag.id}
        precoServicoCents={ag.servico.precoCents}
        comissaoServicoOverride={ag.servico.comissaoPercentualOverride}
        pesoAtual={ag.pet.pesoKg}
        profissionais={profs.map((p) => ({
          id: p.id,
          nome: p.nome,
          crmv: p.crmv,
          comissaoPercentual: p.comissaoPercentual,
        }))}
        fiadoBloqueado={bloqueado}
      />
    </>
  )
}
