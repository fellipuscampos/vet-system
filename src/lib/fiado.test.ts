import { describe, expect, it } from "vitest"
import { gerarParcelas, fiadoBloqueado, calcularComissaoCents } from "./fiado"
import { reaisToCents, formatBRL } from "./money"
import { addDias } from "./dates"

describe("gerarParcelas", () => {
  it("divide em parcelas mensais que somam exatamente o total", () => {
    // R$ 60,00 em 3 parcelas — caso do teste original do MVP Flask
    const parcelas = gerarParcelas(6000, 3, "2026-08-01")
    expect(parcelas).toHaveLength(3)
    expect(parcelas.reduce((s, p) => s + p.valorCents, 0)).toBe(6000)
    expect(parcelas[0].vencimento).toBe("2026-08-01")
    expect(parcelas[1].vencimento).toBe("2026-08-31")
    expect(parcelas[2].vencimento).toBe("2026-09-30")
  })

  it("última parcela absorve arredondamento (valor indivisível)", () => {
    // R$ 100,00 em 3: 33,33 + 33,33 + 33,34
    const parcelas = gerarParcelas(10000, 3, "2026-08-01")
    expect(parcelas[0].valorCents).toBe(3333)
    expect(parcelas[1].valorCents).toBe(3333)
    expect(parcelas[2].valorCents).toBe(3334)
    expect(parcelas.reduce((s, p) => s + p.valorCents, 0)).toBe(10000)
  })

  it("1 parcela única leva o total", () => {
    const parcelas = gerarParcelas(8000, 1, "2026-08-01")
    expect(parcelas).toHaveLength(1)
    expect(parcelas[0].valorCents).toBe(8000)
  })

  it("valor zero ou parcelas inválidas retornam vazio", () => {
    expect(gerarParcelas(0, 3, "2026-08-01")).toHaveLength(0)
    expect(gerarParcelas(-100, 3, "2026-08-01")).toHaveLength(0)
    expect(gerarParcelas(1000, 0, "2026-08-01")).toHaveLength(0)
  })

  it("centavo por parcela não desaparece (7 centavos em 3)", () => {
    const parcelas = gerarParcelas(7, 3, "2026-08-01")
    expect(parcelas.reduce((s, p) => s + p.valorCents, 0)).toBe(7)
  })
})

describe("fiadoBloqueado", () => {
  it("bloqueia só com atraso E saldo no limite ou acima", () => {
    expect(
      fiadoBloqueado({
        saldoPendenteCents: 30000,
        temParcelaAtrasada: true,
        limiteFiadoCents: 30000,
      })
    ).toBe(true)
  })

  it("atraso sozinho não bloqueia (saldo abaixo do limite)", () => {
    expect(
      fiadoBloqueado({
        saldoPendenteCents: 5000,
        temParcelaAtrasada: true,
        limiteFiadoCents: 30000,
      })
    ).toBe(false)
  })

  it("saldo alto sem atraso não bloqueia", () => {
    expect(
      fiadoBloqueado({
        saldoPendenteCents: 100000,
        temParcelaAtrasada: false,
        limiteFiadoCents: 30000,
      })
    ).toBe(false)
  })
})

describe("calcularComissaoCents", () => {
  it("30% de R$ 80,00 = R$ 24,00 (caso do teste original)", () => {
    expect(calcularComissaoCents(8000, 30)).toBe(2400)
  })

  it("arredonda ao centavo", () => {
    // 33% de R$ 10,00 = R$ 3,30
    expect(calcularComissaoCents(1000, 33)).toBe(330)
    // 12,5% de R$ 79,90 = 998,75 → 999
    expect(calcularComissaoCents(7990, 12.5)).toBe(999)
  })

  it("percentual zero ou valor zero = sem comissão", () => {
    expect(calcularComissaoCents(8000, 0)).toBe(0)
    expect(calcularComissaoCents(0, 30)).toBe(0)
  })
})

describe("money", () => {
  it("converte reais (string BR e número) pra centavos", () => {
    expect(reaisToCents("80")).toBe(8000)
    expect(reaisToCents("79,90")).toBe(7990)
    expect(reaisToCents("79.90")).toBe(7990)
    expect(reaisToCents(12.34)).toBe(1234)
    expect(reaisToCents("")).toBe(0)
    expect(reaisToCents("abc")).toBe(0)
  })

  it("formato BR com separador de milhar não perde valor", () => {
    // bug real achado em revisão: "1.234,56" virava 123 centavos
    expect(reaisToCents("1.234,56")).toBe(123456)
    expect(reaisToCents("12.500,00")).toBe(1250000)
    // sem vírgula, ponto é decimal (comportamento documentado: inputs
    // type="number" do navegador mandam "1000" ou "1000.50", nunca "1.000")
    expect(reaisToCents("1.000")).toBe(100)
  })

  it("formata centavos como BRL", () => {
    expect(formatBRL(8000)).toMatch(/80,00/)
    expect(formatBRL(0)).toMatch(/0,00/)
  })
})

describe("dates", () => {
  it("addDias atravessa meses e anos corretamente", () => {
    expect(addDias("2026-12-15", 30)).toBe("2027-01-14")
    expect(addDias("2026-01-31", 30)).toBe("2026-03-02")
  })
})
