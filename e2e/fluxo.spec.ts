import { test, expect, type Page } from "@playwright/test"

/** E2E do fluxo completo do PRD — navegador real contra o build de produção.
 *  Emails únicos por execução: rodadas repetidas não colidem no mesmo dev.db.
 */

const run = Date.now()
const CLINICA_A = { nome: "Clínica E2E A", email: `e2e-a-${run}@test.com`, senha: "senha123" }
const CLINICA_B = { nome: "Clínica E2E B", email: `e2e-b-${run}@test.com`, senha: "senha123" }

function daquiADias(dias: number): string {
  const d = new Date()
  d.setDate(d.getDate() + dias)
  return d.toISOString().slice(0, 10)
}
const proximaDoseVacina = daquiADias(12) // dentro da janela de 14 dias do dashboard

test.describe.configure({ mode: "serial" })

let tutorAUrl = ""

async function cadastrarClinica(page: Page, c: typeof CLINICA_A) {
  await page.goto("/cadastro")
  await page.getByLabel("Nome da clínica").fill(c.nome)
  await page.getByLabel("Email").fill(c.email)
  await page.getByLabel("Senha (mín. 6 caracteres)").fill(c.senha)
  await page.getByRole("button", { name: "Criar conta" }).click()
  await page.waitForURL("**/dashboard")
}

test("cadastro da clínica leva ao dashboard", async ({ page }) => {
  await cadastrarClinica(page, CLINICA_A)
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Hoje")
  // nome da clínica aparece 2x na sidebar (cabeçalho + rodapé de perfil) — .first() desambigua
  await expect(page.getByText(CLINICA_A.nome).first()).toBeVisible()
})

test("login com credenciais válidas e inválidas", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill("senha-errada")
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page.getByText("Email ou senha inválidos.")).toBeVisible()

  // React 19 reseta o form não-controlado após a action — re-preencher os dois campos
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill(CLINICA_A.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/dashboard")
})

test("cadastros base: serviço, veterinário, tutor e pet", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill(CLINICA_A.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/dashboard")

  // serviço — lista vazia, form já aberto
  await page.goto("/servicos")
  await page.getByLabel("Nome*").fill("Consulta")
  await page.getByLabel("Preço (R$)*").fill("80")
  await page.getByRole("button", { name: "Cadastrar" }).click()
  await expect(page.getByRole("cell", { name: "Consulta" })).toBeVisible()
  await expect(page.getByRole("cell", { name: "R$ 80,00" })).toBeVisible()

  // veterinário com 30% de comissão
  await page.goto("/profissionais")
  await page.getByLabel("Nome*").fill("Dra. Ana")
  await page.getByLabel("CRMV").fill("SP-11111")
  await page.getByLabel("Comissão padrão (%)").fill("30")
  await page.getByRole("button", { name: "Cadastrar" }).click()
  await expect(page.getByRole("cell", { name: "Dra. Ana" })).toBeVisible()
  await expect(page.getByRole("cell", { name: "30%" })).toBeVisible()

  // tutor
  await page.goto("/tutores")
  await page.getByLabel("Nome*").fill("João Silva")
  await page.getByLabel("Telefone/WhatsApp").fill("(11) 98888-7777")
  await page.getByRole("button", { name: "Cadastrar" }).click()
  await expect(page.getByRole("cell", { name: "João Silva" })).toBeVisible()

  // pet dentro do tutor
  await page.getByRole("link", { name: "Abrir" }).click()
  await page.waitForURL("**/tutores/**")
  tutorAUrl = page.url()
  await page.getByLabel("Nome*").fill("Rex")
  await page.getByLabel("Peso (kg)").fill("12.5")
  await page.getByRole("button", { name: "Cadastrar pet" }).click()
  await expect(page.getByRole("cell", { name: "Rex" })).toBeVisible()
})

test("agendar encaixe e atender com fiado gera prontuário, parcelas e comissão", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill(CLINICA_A.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/dashboard")

  // encaixe walk-in
  await page.goto("/agenda")
  await page.getByRole("button", { name: "Agendar consulta / encaixe" }).click()
  await page.getByLabel("Encaixe agora", { exact: false }).check()
  await page.getByRole("button", { name: "Agendar", exact: true }).click()
  await expect(page.getByRole("cell", { name: "Rex" })).toBeVisible()

  // atender
  await page.getByRole("link", { name: "Atender" }).click()
  await page.waitForURL("**/atender/**")
  await expect(page.getByRole("heading", { name: /Atendimento — Rex/ })).toBeVisible()

  await page.getByLabel("Motivo/queixa").fill("vômito")
  await page.getByLabel("Anamnese").fill("come ração X")
  await page.getByLabel("Peso (kg)").fill("12.8")
  await page.getByLabel("Diagnóstico / hipótese").fill("gastrite leve")
  await page.getByLabel("Medicamento").fill("Omeprazol pet")
  await page.getByLabel("Dosagem").fill("1mg/kg")

  // vacina aplicada nesta visita — registro estruturado (carteira de vacinação)
  await page.getByRole("button", { name: "+ vacina" }).click()
  await page.getByLabel("Vacina").fill("V10")
  await page.getByLabel("Fabricante").fill("Zoetis")
  await page.getByLabel("Lote").fill("L123")
  await page.getByLabel("Próxima dose").fill(proximaDoseVacina)

  // fiado: entrada R$20, 3 parcelas
  await page.getByLabel("Forma de pagamento*").selectOption("fiado")
  await page.getByLabel("Entrada (R$)").fill("20")
  await page.getByLabel("Nº de parcelas").fill("3")
  await page.getByRole("button", { name: "Concluir atendimento" }).click()

  // volta pra agenda com status concluído
  await page.waitForURL("**/agenda**")
  await expect(page.getByRole("cell", { name: "concluido" })).toBeVisible()
})

test("fiado: 3 parcelas somando R$60, baixa de parcela funciona", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill(CLINICA_A.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/dashboard")

  await page.goto("/fiado")
  // 80 - 20 de entrada = 60 → 3 parcelas de 20
  await expect(page.getByText("R$ 60,00").first()).toBeVisible()
  // escopo na 1ª tabela (parcelas pendentes) — a 2ª tabela (últimas pagas)
  // também pode ter linhas com "João Silva" depois da baixa
  const tabelaPendentes = page.locator("table").first()
  const linhas = tabelaPendentes.getByRole("row").filter({ hasText: "João Silva" })
  await expect(linhas).toHaveCount(3)

  // baixar a primeira parcela
  await page.getByRole("button", { name: "Baixar" }).first().click()
  await expect(linhas).toHaveCount(2)
  await expect(page.getByText("R$ 40,00").first()).toBeVisible()

  // a parcela paga aparece na tabela de "últimas pagas" com opção de recibo/estornar
  await expect(page.getByRole("link", { name: "Recibo" })).toBeVisible()
  await expect(page.getByRole("button", { name: "estornar" })).toBeVisible()
})

test("estornar parcela paga volta pra pendente", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill(CLINICA_A.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/dashboard")

  await page.goto("/fiado")
  const tabelaPendentes = page.locator("table").first()
  const antesDoEstorno = await tabelaPendentes.getByRole("row").filter({ hasText: "João Silva" }).count()

  await page.getByRole("button", { name: "estornar" }).first().click()
  await expect(tabelaPendentes.getByRole("row").filter({ hasText: "João Silva" })).toHaveCount(
    antesDoEstorno + 1
  )
})

test("comissão: 30% de R$80 = R$24 pendente, pagar em lote vira despesa", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill(CLINICA_A.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/dashboard")

  await page.goto("/comissoes")
  await expect(page.getByRole("cell", { name: "R$ 24,00" }).first()).toBeVisible()
  await page.getByRole("button", { name: "Pagar tudo" }).click()
  await expect(page.getByRole("button", { name: "Pagar tudo" })).toHaveCount(0)

  // no financeiro: despesa da comissão lançada
  await page.goto("/financeiro")
  await expect(page.getByText(/Comissões pagas — Dra\. Ana/)).toBeVisible()
})

test("histórico clínico do pet mostra o prontuário completo", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill(CLINICA_A.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/dashboard")

  await page.goto(tutorAUrl)
  await page.getByRole("link", { name: "Histórico" }).click()
  await page.waitForURL("**/pets/**")
  await expect(page.getByText("gastrite leve")).toBeVisible()
  await expect(page.getByText("Omeprazol pet")).toBeVisible()
  await expect(page.getByText(/CRMV SP-11111/)).toBeVisible()
  // peso do pet atualizado pelo atendimento
  await expect(page.getByText(/12\.8 kg/)).toBeVisible()

  // carteira de vacinação — registro estruturado da vacina aplicada
  await expect(page.getByRole("cell", { name: "V10" })).toBeVisible()
  await expect(page.getByRole("cell", { name: "Zoetis" })).toBeVisible()
  await expect(page.getByRole("cell", { name: "L123" })).toBeVisible()
})

test("dashboard mostra lembrete de próxima dose de vacina", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill(CLINICA_A.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/dashboard")

  await expect(page.getByRole("cell", { name: "Rex" }).first()).toBeVisible()
  await expect(page.getByText("Vacina: V10")).toBeVisible()
})

test("editar tutor persiste a mudança", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill(CLINICA_A.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/dashboard")

  await page.goto(tutorAUrl)
  await page.getByRole("button", { name: "Editar" }).click()
  await page.getByLabel("Telefone/WhatsApp").fill("(11) 90000-1111")
  await page.getByRole("button", { name: "Salvar" }).click()
  await expect(page.getByText("(11) 90000-1111")).toBeVisible()
})

test("editar pet e marcar status óbito mostra selo", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill(CLINICA_A.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/dashboard")

  await page.goto(tutorAUrl)
  await page.getByRole("link", { name: "Histórico" }).click()
  await page.waitForURL("**/pets/**")
  await page.getByRole("button", { name: "Editar" }).click()
  await page.getByLabel("Status").selectOption("OBITO")
  await page.getByRole("button", { name: "Salvar" }).click()
  await expect(page.getByText("óbito")).toBeVisible()

  // reverte pra não afetar os testes seguintes (bloqueio de fiado por status ativo etc.)
  await page.getByRole("button", { name: "Editar" }).click()
  await page.getByLabel("Status").selectOption("ATIVO")
  await page.getByRole("button", { name: "Salvar" }).click()
})

test("remarcar agendamento muda data sem cancelar", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill(CLINICA_A.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/dashboard")

  await page.goto("/agenda")
  await page.getByRole("button", { name: "Agendar consulta / encaixe" }).click()
  await page.getByLabel("Encaixe agora", { exact: false }).check()
  await page.getByRole("button", { name: "Agendar", exact: true }).click()

  await page.getByRole("button", { name: "Remarcar" }).click()
  // usa data-testid em vez de getByLabel — o modal de remarcar tem seus
  // próprios labels "Data"/"Hora", que colidiriam com outros campos "Data"/
  // "Hora" da página caso mais de um form esteja com esses rótulos
  await page.getByTestId("remarcar-data").fill("2026-08-20")
  await page.getByTestId("remarcar-hora").fill("14:30")
  await page.getByRole("button", { name: "Salvar" }).click()

  await page.goto("/agenda?dia=2026-08-20")
  await expect(page.getByText("14:30")).toBeVisible()
  await expect(page.getByRole("cell", { name: "agendado" })).toBeVisible()
})

test("venda avulsa com comissão gera receita e comissão sem agendamento", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Email").fill(CLINICA_A.email)
  await page.getByLabel("Senha").fill(CLINICA_A.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/dashboard")

  await page.goto("/venda-avulsa")
  await page.getByLabel("Tutor*").selectOption({ label: "João Silva" })
  await page.getByLabel("Profissional (opcional, gera comissão)").selectOption({
    label: "Dra. Ana — comissão padrão 30%",
  })
  await page.getByLabel("Descrição*").fill("Banho e tosa avulso")
  await page.getByLabel("Valor (R$)*").fill("50")
  await page.getByLabel("Gera comissão?").selectOption("sim")
  await page.getByRole("button", { name: "Registrar venda" }).click()

  await page.waitForURL("**/venda-avulsa?ok=1")
  await expect(page.getByText("Venda registrada com sucesso.")).toBeVisible()

  await page.goto("/comissoes")
  await expect(page.getByText(/Banho e tosa avulso/)).toBeVisible()
})

test("multi-tenant: clínica B não vê nem acessa dados da clínica A", async ({ page }) => {
  await cadastrarClinica(page, CLINICA_B)

  // lista de tutores vazia
  await page.goto("/tutores")
  await expect(page.getByText("Nenhum tutor cadastrado ainda.")).toBeVisible()
  await expect(page.getByRole("cell", { name: "João Silva" })).toHaveCount(0)

  // acesso direto à URL do tutor da clínica A → 404
  const resp = await page.goto(tutorAUrl)
  expect(resp?.status()).toBe(404)
})

test("rota protegida sem sessão redireciona pro login", async ({ page }) => {
  await page.context().clearCookies()
  await page.goto("/dashboard")
  await page.waitForURL("**/login")
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible()
})
