import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requireClinicaId, auth } from "@/lib/auth"
import { formatBR } from "@/lib/dates"
import { BotaoImprimir } from "@/components/botao-imprimir"

export default async function ImprimirProntuarioPage({
  params,
}: {
  params: Promise<{ id: string; prontuarioId: string }>
}) {
  const clinicaId = await requireClinicaId()
  const session = await auth()
  const { id, prontuarioId } = await params

  const prontuario = await prisma.prontuario.findFirst({
    where: { id: prontuarioId, clinicaId, petId: id },
    include: {
      pet: { include: { tutor: true } },
      profissional: true,
      prescricoes: true,
    },
  })
  if (!prontuario) notFound()

  const vitais = [
    prontuario.pesoKg ? `Peso: ${prontuario.pesoKg} kg` : null,
    prontuario.temperaturaC != null ? `Temperatura: ${prontuario.temperaturaC}°C` : null,
    prontuario.freqCardiaca != null ? `FC: ${prontuario.freqCardiaca} bpm` : null,
    prontuario.freqRespiratoria != null ? `FR: ${prontuario.freqRespiratoria} rpm` : null,
    prontuario.mucosas ? `Mucosas: ${prontuario.mucosas}` : null,
    prontuario.escoreCorporal ? `Escore corporal: ${prontuario.escoreCorporal}` : null,
  ].filter(Boolean)

  return (
    <div className="mx-auto max-w-2xl bg-white p-6 text-sm print:p-0">
      <div className="mb-4 flex items-start justify-between border-b border-slate-300 pb-3">
        <div>
          <h1 className="text-xl font-bold">{session?.clinica.nome}</h1>
          <p className="text-slate-500">Prontuário veterinário</p>
        </div>
        <BotaoImprimir />
      </div>

      <p className="mb-1">
        <b>Paciente:</b> {prontuario.pet.nome} ({prontuario.pet.especie.toLowerCase()}
        {prontuario.pet.raca ? `, ${prontuario.pet.raca}` : ""})
      </p>
      <p className="mb-1">
        <b>Tutor:</b> {prontuario.pet.tutor.nome}
      </p>
      <p className="mb-3">
        <b>Data:</b> {formatBR(prontuario.data)} · <b>Veterinário:</b>{" "}
        {prontuario.profissional.nome}
        {prontuario.profissional.crmv ? ` — CRMV ${prontuario.profissional.crmv}` : ""}
      </p>

      {prontuario.motivoQueixa && <p className="mb-1"><b>Queixa:</b> {prontuario.motivoQueixa}</p>}
      {prontuario.anamnese && <p className="mb-1"><b>Anamnese:</b> {prontuario.anamnese}</p>}
      {vitais.length > 0 && <p className="mb-1"><b>Exame físico:</b> {vitais.join(" · ")}</p>}
      {prontuario.diagnostico && <p className="mb-1"><b>Diagnóstico:</b> {prontuario.diagnostico}</p>}
      {prontuario.planoTerapeutico && (
        <p className="mb-1"><b>Plano terapêutico:</b> {prontuario.planoTerapeutico}</p>
      )}
      {prontuario.procedimentos && <p className="mb-1"><b>Procedimentos:</b> {prontuario.procedimentos}</p>}

      {prontuario.prescricoes.length > 0 && (
        <div className="mt-3">
          <p className="font-bold">Prescrição:</p>
          <ul className="ml-5 list-disc">
            {prontuario.prescricoes.map((m) => (
              <li key={m.id}>
                {[m.medicamento, m.dosagem, m.via, m.frequencia, m.duracao].filter(Boolean).join(" — ")}
              </li>
            ))}
          </ul>
        </div>
      )}

      {prontuario.retornoRecomendado && (
        <p className="mt-3"><b>Retorno recomendado:</b> {formatBR(prontuario.retornoRecomendado)}</p>
      )}
      {prontuario.observacoes && <p className="mt-1"><b>Observações:</b> {prontuario.observacoes}</p>}

      <div className="mt-16 border-t border-slate-300 pt-2 text-center text-xs text-slate-400">
        Assinatura do veterinário responsável
      </div>
    </div>
  )
}
