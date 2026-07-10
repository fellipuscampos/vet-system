import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { formatBRL } from "@/lib/money"
import { formatBR, dataLocalISO } from "@/lib/dates"
import { criarPet, editarTutor } from "@/actions/cadastros"
import {
  Tabela, Vazio, BtnLink, Btn, Campo, FormGrid, inputCls,
} from "@/components/ui"
import { Detalhes } from "@/components/detalhes"
import { AutoCloseForm } from "@/components/auto-close-form"
import { ToggleEditar } from "@/components/toggle-editar"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"

export default async function TutorDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const clinicaId = await requireClinicaId()
  const { id } = await params

  const tutor = await prisma.tutor.findFirst({
    where: { id, clinicaId },
    include: {
      pets: { orderBy: { nome: "asc" } },
      fiados: {
        include: {
          receita: true,
          parcelas: { where: { status: "PENDENTE" } },
        },
        orderBy: { criadoEm: "desc" },
      },
    },
  })
  if (!tutor) notFound()

  const saldoDevedor = tutor.fiados.reduce(
    (s, f) => s + f.parcelas.reduce((s2, p) => s2 + p.valorCents, 0),
    0
  )

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/tutores" className="inline-flex items-center gap-1 text-brand-600 hover:underline">
          <ArrowLeft size={14} strokeWidth={2} /> Tutores
        </Link>
      </p>
      <h1 className="text-2xl font-bold">{tutor.nome}</h1>
      <div className="mb-4">
        <ToggleEditar
          view={
            <p className="text-sm text-ink-muted">
              {tutor.telefone ?? "sem telefone"} · {tutor.email ?? "sem email"} ·{" "}
              {tutor.endereco ?? "sem endereço"}
            </p>
          }
          action={editarTutor}
          editarCampos={
            <FormGrid>
              <input type="hidden" name="id" value={tutor.id} />
              <Campo label="Nome*">
                <input name="nome" defaultValue={tutor.nome} required className={inputCls} />
              </Campo>
              <Campo label="Telefone/WhatsApp">
                <input name="telefone" defaultValue={tutor.telefone ?? ""} className={inputCls} />
              </Campo>
              <Campo label="Email">
                <input name="email" defaultValue={tutor.email ?? ""} className={inputCls} />
              </Campo>
              <Campo label="Endereço">
                <input name="endereco" defaultValue={tutor.endereco ?? ""} className={inputCls} />
              </Campo>
            </FormGrid>
          }
        />
      </div>

      {saldoDevedor > 0 && (
        <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
          Saldo devedor em fiado: <strong>{formatBRL(saldoDevedor)}</strong>
        </div>
      )}

      <h2 className="mb-2 text-lg font-semibold">Pets</h2>
      {tutor.pets.length === 0 ? (
        <Vazio>Nenhum pet cadastrado.</Vazio>
      ) : (
        <Tabela cabecalho={["Nome", "Espécie", "Raça", "Peso", "Status", ""]}>
          {tutor.pets.map((p) => (
            <tr key={p.id}>
              <td className="px-3 py-2">{p.nome}</td>
              <td className="px-3 py-2 lowercase">{p.especie}</td>
              <td className="px-3 py-2">{p.raca ?? "—"}</td>
              <td className="px-3 py-2">{p.pesoKg ? `${p.pesoKg} kg` : "—"}</td>
              <td className="px-3 py-2 lowercase">{p.status}</td>
              <td className="px-3 py-2">
                <BtnLink href={`/pets/${p.id}`}>Histórico</BtnLink>
              </td>
            </tr>
          ))}
        </Tabela>
      )}

      <Detalhes resumo="+ Novo pet" aberto={tutor.pets.length === 0}>
        <AutoCloseForm action={criarPet}>
          <input type="hidden" name="tutorId" value={tutor.id} />
          <FormGrid>
            <Campo label="Nome*">
              <input name="nome" required className={inputCls} />
            </Campo>
            <Campo label="Espécie">
              <select name="especie" className={inputCls}>
                <option value="CAO">cão</option>
                <option value="GATO">gato</option>
                <option value="OUTRO">outro</option>
              </select>
            </Campo>
            <Campo label="Raça">
              <input name="raca" className={inputCls} />
            </Campo>
            <Campo label="Nascimento">
              <input type="date" name="dataNascimento" className={inputCls} />
            </Campo>
            <Campo label="Idade estimada">
              <input name="idadeEstimada" placeholder="ex: ~3 anos" className={inputCls} />
            </Campo>
            <Campo label="Sexo">
              <select name="sexo" className={inputCls}>
                <option value="">—</option>
                <option value="macho">macho</option>
                <option value="femea">fêmea</option>
              </select>
            </Campo>
            <Campo label="Porte">
              <select name="porte" className={inputCls}>
                <option value="">—</option>
                <option value="pequeno">pequeno</option>
                <option value="medio">médio</option>
                <option value="grande">grande</option>
              </select>
            </Campo>
            <Campo label="Peso (kg)">
              <input type="number" step="0.1" name="pesoKg" className={inputCls} />
            </Campo>
            <Campo label="Cor/pelagem">
              <input name="corPelagem" className={inputCls} />
            </Campo>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <input type="checkbox" name="castrado" /> Castrado
            </label>
            <Campo label="Alergias/observações" full>
              <textarea name="alergiasObs" rows={2} className={inputCls} />
            </Campo>
            <div>
              <Btn>Cadastrar pet</Btn>
            </div>
          </FormGrid>
        </AutoCloseForm>
      </Detalhes>

      {tutor.fiados.length > 0 && (
        <>
          <h2 className="mb-2 mt-6 text-lg font-semibold">Fiados</h2>
          <Tabela cabecalho={["Data", "Referente a", "Total", "Saldo pendente", "Status"]}>
            {tutor.fiados.map((f) => (
              <tr key={f.id}>
                <td className="px-3 py-2">{formatBR(dataLocalISO(f.criadoEm))}</td>
                <td className="px-3 py-2">{f.receita.descricao}</td>
                <td className="px-3 py-2">{formatBRL(f.valorTotalCents)}</td>
                <td className="px-3 py-2">
                  {formatBRL(f.parcelas.reduce((s, p) => s + p.valorCents, 0))}
                </td>
                <td className="px-3 py-2 lowercase">{f.status}</td>
              </tr>
            ))}
          </Tabela>
        </>
      )}
    </>
  )
}
