import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { auth, requireClinicaId } from "@/lib/auth"
import { formatBRL } from "@/lib/money"
import { hojeISO, formatBR } from "@/lib/dates"
import { waLink } from "@/lib/whatsapp"
import { criarAgendamento } from "@/actions/agenda"
import {
  Tabela, Vazio, BtnLink, Btn, Campo, FormGrid, inputCls, PageHeader,
} from "@/components/ui"
import { Detalhes } from "@/components/detalhes"
import { AutoCloseForm } from "@/components/auto-close-form"
import { LinhaAgendamento } from "./linha-agendamento"

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string }>
}) {
  const clinicaId = await requireClinicaId()
  const session = await auth()
  const { dia: diaParam } = await searchParams
  const dia = diaParam || hojeISO()

  const [agendamentos, pets, servicos, profs] = await Promise.all([
    prisma.agendamento.findMany({
      where: { clinicaId, data: dia },
      include: {
        pet: { include: { tutor: true } },
        servico: true,
        profissional: true,
      },
      orderBy: [{ status: "asc" }, { hora: "asc" }],
    }),
    prisma.pet.findMany({
      where: { clinicaId, status: "ATIVO" },
      include: { tutor: true },
      orderBy: { nome: "asc" },
    }),
    prisma.servico.findMany({
      where: { clinicaId, ativo: true },
      orderBy: { nome: "asc" },
    }),
    prisma.profissional.findMany({
      where: { clinicaId, ativo: true },
      orderBy: { nome: "asc" },
    }),
  ])

  return (
    <>
      <PageHeader titulo="Agenda" subtitulo="Consultas e encaixes do dia" />

      <form method="get" className="mb-3 flex items-center gap-2">
        <input type="date" name="dia" defaultValue={dia} className={inputCls} />
        <Btn>Ver dia</Btn>
        {dia !== hojeISO() && <BtnLink href="/agenda">Hoje</BtnLink>}
      </form>

      <Detalhes resumo="+ Agendar consulta / encaixe">
        {pets.length === 0 ? (
          <Vazio>
            Cadastre um{" "}
            <Link href="/tutores" className="not-italic text-brand-600 underline">
              tutor com pet
            </Link>{" "}
            primeiro.
          </Vazio>
        ) : servicos.length === 0 ? (
          <Vazio>
            Cadastre um{" "}
            <Link href="/servicos" className="not-italic text-brand-600 underline">
              serviço
            </Link>{" "}
            primeiro.
          </Vazio>
        ) : (
          <AutoCloseForm action={criarAgendamento}>
            <FormGrid>
              <Campo label="Pet*">
                <select name="petId" required className={inputCls}>
                  {pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome} ({p.tutor.nome})
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo label="Serviço*">
                <select name="servicoId" required className={inputCls}>
                  {servicos.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nome} — {formatBRL(s.precoCents)}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo label="Veterinário">
                <select name="profissionalId" className={inputCls}>
                  <option value="">definir na hora</option>
                  {profs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo label="Data">
                <input type="date" name="data" defaultValue={dia} className={inputCls} />
              </Campo>
              <Campo label="Hora">
                <input type="time" name="hora" defaultValue="09:00" className={inputCls} />
              </Campo>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <input type="checkbox" name="encaixe" />
                Encaixe agora (walk-in, entra hoje com a hora atual)
              </label>
              <Campo label="Observações" full>
                <input name="observacoes" className={inputCls} />
              </Campo>
              <div>
                <Btn>Agendar</Btn>
              </div>
            </FormGrid>
          </AutoCloseForm>
        )}
      </Detalhes>

      {agendamentos.length === 0 ? (
        <Vazio>Nada agendado pra {formatBR(dia)}.</Vazio>
      ) : (
        <Tabela cabecalho={["Hora", "Pet", "Tutor", "Serviço", "Vet", "Status", ""]}>
          {agendamentos.map((a) => {
            const lembrete =
              a.status === "AGENDADO"
                ? waLink(
                    a.pet.tutor.telefone,
                    `Olá ${a.pet.tutor.nome}! Lembrete da consulta de ${a.pet.nome} em ${formatBR(a.data)} às ${a.hora} — ${session?.clinica.nome ?? ""}.`
                  )
                : null
            return (
              <LinhaAgendamento
                key={a.id}
                ag={{
                  id: a.id,
                  data: a.data,
                  hora: a.hora,
                  status: a.status,
                  servicoId: a.servicoId,
                  profissionalId: a.profissionalId,
                  petNome: a.pet.nome,
                  tutorNome: a.pet.tutor.nome,
                  servicoNome: a.servico.nome,
                  servicoPrecoCents: a.servico.precoCents,
                  profissionalNome: a.profissional?.nome ?? null,
                }}
                servicos={servicos}
                profs={profs}
                lembreteHref={lembrete}
              />
            )
          })}
        </Tabela>
      )}
    </>
  )
}
