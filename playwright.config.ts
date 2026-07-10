import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  workers: 1, // fluxo é sequencial (dados de um passo alimentam o próximo)
  use: {
    baseURL: "http://localhost:3000",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm start",
    port: 3000,
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
