import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { criarServico } from "@/actions/cadastros"
import {
  Tabela, Vazio, Btn, Campo, FormGrid, inputCls, PageHeader,
} from "@/components/ui"
import { Detalhes } from "@/components/detalhes"
import { AutoCloseForm } from "@/components/auto-close-form"
import { LinhaServico } from "./linha-servico"

export default async function ServicosPage() {
  const clinicaId = await requireClinicaId()
  const servicos = await prisma.servico.findMany({
    where: { clinicaId, ativo: true },
    orderBy: { nome: "asc" },
  })

  return (
    <>
      <PageHeader titulo="Serviços" subtitulo="Consultas e procedimentos oferecidos" />

      <Detalhes resumo="+ Novo serviço" aberto={servicos.length === 0}>
        <AutoCloseForm action={criarServico}>
          <FormGrid>
            <Campo label="Nome*">
              <input name="nome" required placeholder="ex: Consulta, Vacina V10..." className={inputCls} />
            </Campo>
            <Campo label="Preço (R$)*">
              <input type="number" step="0.01" name="preco" required className={inputCls} />
            </Campo>
            <Campo label="Duração (min)">
              <input type="number" name="duracaoMin" defaultValue={30} className={inputCls} />
            </Campo>
            <Campo label="Comissão específica (%)">
              <input
                type="number"
                step="0.5"
                name="comissaoOverride"
                placeholder="em branco = padrão do vet"
                className={inputCls}
              />
            </Campo>
            <div>
              <Btn>Cadastrar</Btn>
            </div>
          </FormGrid>
        </AutoCloseForm>
      </Detalhes>

      {servicos.length === 0 ? (
        <Vazio>Nenhum serviço cadastrado.</Vazio>
      ) : (
        <Tabela cabecalho={["Nome", "Preço", "Duração", ""]}>
          {servicos.map((s) => (
            <LinhaServico key={s.id} servico={s} />
          ))}
        </Tabela>
      )}
    </>
  )
}
