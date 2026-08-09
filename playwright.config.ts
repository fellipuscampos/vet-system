import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  workers: 1, // fluxo é sequencial (dados de um passo alimentam o próximo)
  // mitigação padrão pra timing entre clique do Playwright e revalidação de
  // Server Action (não é bug de lógica — ver AUDITORIA-INTERNA.md). Só em CI
  // pra não mascarar regressão real durante desenvolvimento local.
  retries: process.env.CI ? 2 : 0,
  expect: {
    // achado: em execução da suíte inteira (14 testes seguidos escrevendo no
    // mesmo SQLite), a resposta ocasionalmente passa dos 5s padrão sob
    // contenção — não é um bug de lógica (isolado, sempre responde em <1s).
    timeout: 10_000,
  },
  use: {
    baseURL: "http://localhost:3000",
    screenshot: "only-on-failure",
    actionTimeout: 10_000,
  },
  webServer: {
    command: "npm start",
    port: 3000,
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
