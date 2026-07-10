/** Datas de agenda/vencimento como string YYYY-MM-DD no fuso local da clínica. */

/** Converte um Date (ex: `criadoEm` do Prisma) pra YYYY-MM-DD no fuso local —
 * NUNCA usar `date.toISOString().slice(0, 10)` pra isso: toISOString() é
 * sempre UTC, então um registro das 23h de BRT (UTC-3) vira o dia seguinte. */
export function dataLocalISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export function hojeISO(): string {
  return dataLocalISO(new Date())
}

export function agoraHHMM(): string {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

export function addDias(iso: string, dias: number): string {
  const [y, m, d] = iso.split("-").map(Number)
  const dt = new Date(y, m - 1, d + dias)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`
}

export function formatBR(iso: string | null | undefined): string {
  if (!iso) return "—"
  const [y, m, d] = iso.slice(0, 10).split("-")
  return `${d}/${m}/${y}`
}

export function mesAtual(): string {
  return hojeISO().slice(0, 7) // YYYY-MM
}
