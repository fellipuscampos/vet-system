import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { criarTutor } from "@/actions/cadastros"
import {
  Tabela, Vazio, BtnLink, Btn, Campo, FormGrid, inputCls, PageHeader,
} from "@/components/ui"
import { Detalhes } from "@/components/detalhes"
import { AutoCloseForm } from "@/components/auto-close-form"

export default async function TutoresPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const clinicaId = await requireClinicaId()
  const { q } = await searchParams

  const tutores = await prisma.tutor.findMany({
    where: { clinicaId, ...(q ? { nome: { contains: q } } : {}) },
    include: { _count: { select: { pets: true } } },
    orderBy: { nome: "asc" },
  })

  return (
    <>
      <PageHeader titulo="Tutores" subtitulo="Clientes cadastrados e seus pets" />

      <form method="get" className="mb-3 flex items-center gap-2">
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Buscar por nome..."
          className={inputCls}
        />
        <Btn>Buscar</Btn>
      </form>

      <Detalhes resumo="+ Novo tutor" aberto={tutores.length === 0}>
        <AutoCloseForm action={criarTutor}>
          <FormGrid>
            <Campo label="Nome*">
              <input name="nome" required className={inputCls} />
            </Campo>
            <Campo label="Telefone/WhatsApp">
              <input name="telefone" placeholder="(11) 99999-9999" className={inputCls} />
            </Campo>
            <Campo label="Email">
              <input name="email" className={inputCls} />
            </Campo>
            <Campo label="Endereço">
              <input name="endereco" className={inputCls} />
            </Campo>
            <div>
              <Btn>Cadastrar</Btn>
            </div>
          </FormGrid>
        </AutoCloseForm>
      </Detalhes>

      {tutores.length === 0 ? (
        <Vazio>Nenhum tutor cadastrado ainda.</Vazio>
      ) : (
        <Tabela cabecalho={["Nome", "Telefone", "Pets", ""]}>
          {tutores.map((t) => (
            <tr key={t.id}>
              <td className="px-3 py-2">{t.nome}</td>
              <td className="px-3 py-2">{t.telefone ?? "—"}</td>
              <td className="px-3 py-2">{t._count.pets}</td>
              <td className="px-3 py-2">
                <BtnLink href={`/tutores/${t.id}`}>Abrir</BtnLink>
              </td>
            </tr>
          ))}
        </Tabela>
      )}
    </>
  )
}
