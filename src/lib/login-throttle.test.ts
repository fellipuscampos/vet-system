import { describe, expect, it } from "vitest"
import { loginBloqueado, registrarFalhaLogin, limparTentativasLogin } from "./login-throttle"

describe("login-throttle", () => {
  it("não bloqueia antes do limite de falhas", () => {
    const email = "sem-bloqueio@teste.com"
    for (let i = 0; i < 4; i++) registrarFalhaLogin(email)
    expect(loginBloqueado(email)).toBe(false)
  })

  it("bloqueia depois do limite e libera após o backoff passar", () => {
    const email = "bloqueia@teste.com"
    const t0 = 1_000_000
    for (let i = 0; i < 5; i++) registrarFalhaLogin(email, t0)
    expect(loginBloqueado(email, t0)).toBe(true)
    expect(loginBloqueado(email, t0 + 29_000)).toBe(true)
    expect(loginBloqueado(email, t0 + 31_000)).toBe(false)
  })

  it("email é case-insensitive e sem espaço nas pontas", () => {
    const t0 = 2_000_000
    for (let i = 0; i < 5; i++) registrarFalhaLogin("Maiuscula@Teste.com  ", t0)
    expect(loginBloqueado("  maiuscula@teste.com", t0)).toBe(true)
  })

  it("login bem-sucedido limpa o histórico de falhas", () => {
    const email = "limpa@teste.com"
    const t0 = 3_000_000
    for (let i = 0; i < 5; i++) registrarFalhaLogin(email, t0)
    expect(loginBloqueado(email, t0)).toBe(true)
    limparTentativasLogin(email)
    expect(loginBloqueado(email, t0)).toBe(false)
  })

  it("backoff cresce a cada nova falha além do limite", () => {
    const email = "backoff-cresce@teste.com"
    const t0 = 4_000_000
    for (let i = 0; i < 6; i++) registrarFalhaLogin(email, t0) // 6ª falha = 2º nível de backoff (60s)
    expect(loginBloqueado(email, t0 + 31_000)).toBe(true)
    expect(loginBloqueado(email, t0 + 61_000)).toBe(false)
  })
})
