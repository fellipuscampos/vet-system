import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { PageHeader } from "@/components/ui"
import { ConfigForm } from "./form"

export default async function ConfigPage() {
  const clinicaId = await requireClinicaId()
  const clinica = await prisma.clinica.findUniqueOrThrow({
    where: { id: clinicaId },
  })

  return (
    <>
      <PageHeader titulo="Configurações" subtitulo="Dados da clínica, PIX e limite de fiado" />
      <ConfigForm
        nome={clinica.nome}
        telefone={clinica.telefone ?? ""}
        endereco={clinica.endereco ?? ""}
        pixChave={clinica.pixChave ?? ""}
        limiteFiado={(clinica.limiteFiadoCents / 100).toFixed(0)}
      />
      <p className="mt-3 text-xs text-ink-muted">
        Limite de fiado: quando um tutor tem parcela atrasada E saldo devedor no
        limite ou acima dele, o sistema bloqueia novo fiado pra ele até regularizar.
      </p>
      <p className="mt-1 text-xs text-ink-muted">
        Chave PIX: incluída automaticamente nas mensagens de cobrança via WhatsApp
        (tela Fiado) — o recebimento acontece direto entre você e o tutor, o
        sistema não intermedia nem processa o pagamento.
      </p>
    </>
  )
}
