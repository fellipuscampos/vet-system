import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { Vazio, PageHeader } from "@/components/ui"
import { FormVendaAvulsa } from "./form"

export default async function VendaAvulsaPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>
}) {
  const clinicaId = await requireClinicaId()
  const { ok } = await searchParams

  const [tutores, profissionais] = await Promise.all([
    prisma.tutor.findMany({ where: { clinicaId }, orderBy: { nome: "asc" } }),
    prisma.profissional.findMany({ where: { clinicaId, ativo: true }, orderBy: { nome: "asc" } }),
  ])

  return (
    <>
      <PageHeader
        titulo="Venda avulsa de balcão"
        subtitulo="Produto ou serviço sem consulta agendada (ex: ração, antipulgas, banho e tosa). Não gera prontuário."
      />

      {ok && (
        <div className="mb-4 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2 text-sm text-brand-700">
          Venda registrada com sucesso.
        </div>
      )}

      {tutores.length === 0 ? (
        <Vazio>
          Cadastre um{" "}
          <Link href="/tutores" className="not-italic text-brand-600 underline">
            tutor
          </Link>{" "}
          primeiro.
        </Vazio>
      ) : (
        <FormVendaAvulsa
          tutores={tutores.map((t) => ({ id: t.id, nome: t.nome }))}
          profissionais={profissionais.map((p) => ({
            id: p.id,
            nome: p.nome,
            comissaoPercentual: p.comissaoPercentual,
          }))}
        />
      )}
    </>
  )
}
