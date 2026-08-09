import { notFound } from "next/navigation"
import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { formatBR, dataLocalISO } from "@/lib/dates"
import { editarPet } from "@/actions/cadastros"
import { Vazio, Campo, FormGrid, BtnLink, inputCls } from "@/components/ui"
import { ToggleEditar } from "@/components/toggle-editar"
import { ArrowLeft, AlertTriangle } from "lucide-react"

export default async function PetDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const clinicaId = await requireClinicaId()
  const { id } = await params

  const pet = await prisma.pet.findFirst({
    where: { id, clinicaId },
    include: {
      tutor: true,
      prontuarios: {
        include: {
          profissional: true,
          prescricoes: true,
          agendamento: { include: { servico: true } },
        },
        orderBy: { data: "desc" },
      },
      vacinacoes: {
        orderBy: { dataAplicacao: "desc" },
      },
    },
  })
  if (!pet) notFound()

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={`/tutores/${pet.tutorId}`} className="inline-flex items-center gap-1 text-brand-600 hover:underline">
          <ArrowLeft size={14} strokeWidth={2} /> {pet.tutor.nome}
        </Link>
      </p>
      <h1 className="text-2xl font-bold">
        {pet.nome}{" "}
        <span className="text-base font-normal text-ink-muted">
          ({pet.especie.toLowerCase()}
          {pet.raca ? `, ${pet.raca}` : ""})
        </span>
        {pet.status !== "ATIVO" && (
          <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600">
            {pet.status === "OBITO" ? "óbito" : "perdido"}
          </span>
        )}
      </h1>

      <ToggleEditar
        view={
          <>
            <p className="mb-2 text-sm text-ink-muted">
              {[
                pet.sexo,
                pet.porte,
                pet.pesoKg ? `${pet.pesoKg} kg` : null,
                pet.castrado ? "castrado" : null,
                pet.dataNascimento
                  ? `nasc. ${formatBR(dataLocalISO(pet.dataNascimento))}`
                  : pet.idadeEstimada,
                pet.corPelagem,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {pet.alergiasObs && (
              <div className="mb-4 flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
                <AlertTriangle size={15} strokeWidth={2} className="shrink-0" /> {pet.alergiasObs}
              </div>
            )}
          </>
        }
        action={editarPet}
        editarCampos={
          <FormGrid>
            <input type="hidden" name="id" value={pet.id} />
            <Campo label="Nome*">
              <input name="nome" defaultValue={pet.nome} required className={inputCls} />
            </Campo>
            <Campo label="Espécie">
              <select name="especie" defaultValue={pet.especie} className={inputCls}>
                <option value="CAO">cão</option>
                <option value="GATO">gato</option>
                <option value="OUTRO">outro</option>
              </select>
            </Campo>
            <Campo label="Raça">
              <input name="raca" defaultValue={pet.raca ?? ""} className={inputCls} />
            </Campo>
            <Campo label="Nascimento">
              <input
                type="date"
                name="dataNascimento"
                defaultValue={pet.dataNascimento ? dataLocalISO(pet.dataNascimento) : ""}
                className={inputCls}
              />
            </Campo>
            <Campo label="Idade estimada">
              <input name="idadeEstimada" defaultValue={pet.idadeEstimada ?? ""} className={inputCls} />
            </Campo>
            <Campo label="Sexo">
              <select name="sexo" defaultValue={pet.sexo ?? ""} className={inputCls}>
                <option value="">—</option>
                <option value="macho">macho</option>
                <option value="femea">fêmea</option>
              </select>
            </Campo>
            <Campo label="Porte">
              <select name="porte" defaultValue={pet.porte ?? ""} className={inputCls}>
                <option value="">—</option>
                <option value="pequeno">pequeno</option>
                <option value="medio">médio</option>
                <option value="grande">grande</option>
              </select>
            </Campo>
            <Campo label="Peso (kg)">
              <input type="number" step="0.1" name="pesoKg" defaultValue={pet.pesoKg ?? ""} className={inputCls} />
            </Campo>
            <Campo label="Cor/pelagem">
              <input name="corPelagem" defaultValue={pet.corPelagem ?? ""} className={inputCls} />
            </Campo>
            <Campo label="Status">
              <select name="status" defaultValue={pet.status} className={inputCls}>
                <option value="ATIVO">ativo</option>
                <option value="OBITO">óbito</option>
                <option value="PERDIDO">perdido</option>
              </select>
            </Campo>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <input type="checkbox" name="castrado" defaultChecked={pet.castrado} /> Castrado
            </label>
            <Campo label="Alergias/observações" full>
              <textarea name="alergiasObs" rows={2} defaultValue={pet.alergiasObs ?? ""} className={inputCls} />
            </Campo>
          </FormGrid>
        }
      />

      <h2 className="mb-2 mt-4 text-lg font-semibold">Carteira de vacinação</h2>
      {pet.vacinacoes.length === 0 ? (
        <Vazio>Nenhuma vacina registrada ainda.</Vazio>
      ) : (
        <div className="mb-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-xs text-ink-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Data</th>
                <th className="px-3 py-2 font-medium">Vacina</th>
                <th className="px-3 py-2 font-medium">Fabricante</th>
                <th className="px-3 py-2 font-medium">Lote</th>
                <th className="px-3 py-2 font-medium">Próxima dose</th>
              </tr>
            </thead>
            <tbody>
              {pet.vacinacoes.map((v) => (
                <tr key={v.id} className="border-b border-slate-50 last:border-0">
                  <td className="px-3 py-2">{formatBR(v.dataAplicacao)}</td>
                  <td className="px-3 py-2">{v.nome}</td>
                  <td className="px-3 py-2">{v.fabricante ?? "—"}</td>
                  <td className="px-3 py-2">{v.lote ?? "—"}</td>
                  <td className="px-3 py-2">{v.proximaDose ? formatBR(v.proximaDose) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mb-2 mt-4 text-lg font-semibold">Histórico clínico</h2>
      {pet.prontuarios.length === 0 ? (
        <Vazio>Nenhum atendimento registrado ainda.</Vazio>
      ) : (
        pet.prontuarios.map((pr) => {
          const vitais = [
            pr.pesoKg ? `peso ${pr.pesoKg}kg` : null,
            pr.temperaturaC != null ? `temp ${pr.temperaturaC}°C` : null,
            pr.freqCardiaca != null ? `FC ${pr.freqCardiaca}` : null,
            pr.freqRespiratoria != null ? `FR ${pr.freqRespiratoria}` : null,
            pr.mucosas ? `mucosas ${pr.mucosas}` : null,
            pr.escoreCorporal ? `escore ${pr.escoreCorporal}` : null,
          ].filter(Boolean)
          return (
            <div
              key={pr.id}
              className="mb-3 rounded-xl border border-slate-200 bg-white p-4 text-sm"
            >
              <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 text-ink-muted">
                <span>
                  <strong className="text-slate-700">{formatBR(pr.data)}</strong> —{" "}
                  {pr.agendamento.servico.nome} · Dr(a). {pr.profissional.nome}
                  {pr.profissional.crmv ? ` (CRMV ${pr.profissional.crmv})` : ""}
                </span>
                <BtnLink href={`/pets/${pet.id}/prontuarios/${pr.id}/imprimir`}>
                  Imprimir
                </BtnLink>
              </div>
              {pr.motivoQueixa && (
                <p><b>Queixa:</b> {pr.motivoQueixa}</p>
              )}
              {pr.anamnese && (
                <p><b>Anamnese:</b> {pr.anamnese}</p>
              )}
              {vitais.length > 0 && (
                <p><b>Exame físico:</b> {vitais.join(" · ")}</p>
              )}
              {pr.diagnostico && (
                <p><b>Diagnóstico:</b> {pr.diagnostico}</p>
              )}
              {pr.planoTerapeutico && (
                <p><b>Plano terapêutico:</b> {pr.planoTerapeutico}</p>
              )}
              {pr.procedimentos && (
                <p><b>Procedimentos:</b> {pr.procedimentos}</p>
              )}
              {pr.prescricoes.length > 0 && (
                <>
                  <p><b>Prescrição:</b></p>
                  <ul className="ml-5 list-disc">
                    {pr.prescricoes.map((m) => (
                      <li key={m.id}>
                        {[m.medicamento, m.dosagem, m.via, m.frequencia, m.duracao]
                          .filter(Boolean)
                          .join(" — ")}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {pr.evolucao && (
                <p><b>Evolução:</b> {pr.evolucao}</p>
              )}
              {pr.retornoRecomendado && (
                <p><b>Retorno:</b> {formatBR(pr.retornoRecomendado)}</p>
              )}
              {pr.observacoes && (
                <p><b>Obs:</b> {pr.observacoes}</p>
              )}
            </div>
          )
        })
      )}
    </>
  )
}
