/** Dinheiro sempre em centavos inteiros — conversão só na borda (input/exibição). */

export function reaisToCents(reais: string | number): number {
  let n: number
  if (typeof reais === "string") {
    let s = reais.trim()
    if (s.includes(",")) {
      // formato BR: pontos são separador de milhar, vírgula é decimal
      // ("1.234,56" → 123456 centavos, não 123)
      s = s.replace(/\./g, "").replace(",", ".")
    }
    n = parseFloat(s)
  } else {
    n = reais
  }
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100)
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  })
}
