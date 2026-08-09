import { describe, expect, it } from "vitest"
import { mesclarLembretes, type ItemLembrete } from "./lembretes"

function item(overrides: Partial<ItemLembrete>): ItemLembrete {
  return {
    tipo: "retorno",
    data: "2026-08-10",
    petId: "pet1",
    petNome: "Rex",
    tutorNome: "Maria",
    tutorTelefone: null,
    ...overrides,
  }
}

describe("mesclarLembretes", () => {
  it("ordena por data crescente, misturando retorno e vacina", () => {
    const itens = [
      item({ tipo: "retorno", data: "2026-08-15", petNome: "Bidu" }),
      item({ tipo: "vacina", data: "2026-08-10", petNome: "Rex", detalhe: "V10" }),
    ]
    const result = mesclarLembretes(itens)
    expect(result.map((i) => i.petNome)).toEqual(["Rex", "Bidu"])
  })

  it("em caso de empate na data, desempata por nome do pet", () => {
    const itens = [
      item({ data: "2026-08-10", petNome: "Zeus" }),
      item({ data: "2026-08-10", petNome: "Amora" }),
    ]
    const result = mesclarLembretes(itens)
    expect(result.map((i) => i.petNome)).toEqual(["Amora", "Zeus"])
  })

  it("nao muta o array original", () => {
    const itens = [item({ data: "2026-08-15" }), item({ data: "2026-08-10" })]
    const copia = [...itens]
    mesclarLembretes(itens)
    expect(itens).toEqual(copia)
  })

  it("lista vazia retorna vazio", () => {
    expect(mesclarLembretes([])).toEqual([])
  })
})
