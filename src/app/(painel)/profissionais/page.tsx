import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { criarProfissional } from "@/actions/cadastros"
import {
  Tabela, Vazio, Btn, Campo, FormGrid, inputCls, PageHeader,
} from "@/components/ui"
import { Detalhes } from "@/components/detalhes"
import { AutoCloseForm } from "@/components/auto-close-form"
import { LinhaProfissional } from "./linha-profissional"

export default async function ProfissionaisPage() {
  const clinicaId = await requireClinicaId()
  const profissionais = await prisma.profissional.findMany({
    where: { clinicaId, ativo: true },
    include: { comissoes: { where: { statusPagamento: "PENDENTE" } } },
    orderBy: { nome: "asc" },
  })

  return (
    <>
      <PageHeader titulo="Equipe" subtitulo="Veterinários e comissão de cada um" />

      <Detalhes resumo="+ Novo veterinário" aberto={profissionais.length === 0}>
        <AutoCloseForm action={criarProfissional}>
          <FormGrid>
            <Campo label="Nome*">
              <input name="nome" required className={inputCls} />
            </Campo>
            <Campo label="CRMV">
              <input name="crmv" placeholder="ex: SP-12345" className={inputCls} />
            </Campo>
            <Campo label="Telefone">
              <input name="telefone" className={inputCls} />
            </Campo>
            <Campo label="Comissão padrão (%)">
              <input
                type="number"
                step="0.5"
                name="comissaoPercentual"
                defaultValue={0}
                placeholder="ex: 30"
                className={inputCls}
              />
            </Campo>
            <div>
              <Btn>Cadastrar</Btn>
            </div>
          </FormGrid>
        </AutoCloseForm>
        <p className="mt-2 text-xs text-ink-muted">
          A comissão % é aplicada automaticamente sobre o valor de cada atendimento
          concluído por esse vet — dá pra ajustar caso a caso na tela de atendimento.
        </p>
      </Detalhes>

      {profissionais.length === 0 ? (
        <Vazio>Nenhum veterinário cadastrado.</Vazio>
      ) : (
        <Tabela cabecalho={["Nome", "CRMV", "Comissão padrão", "Comissão pendente", ""]}>
          {profissionais.map((p) => (
            <LinhaProfissional
              key={p.id}
              profissional={{
                id: p.id,
                nome: p.nome,
                crmv: p.crmv,
                telefone: p.telefone,
                comissaoPercentual: p.comissaoPercentual,
                comissaoPendenteCents: p.comissoes.reduce((s, c) => s + c.valorComissaoCents, 0),
                extratoToken: p.extratoToken,
              }}
            />
          ))}
        </Tabela>
      )}
    </>
  )
}
