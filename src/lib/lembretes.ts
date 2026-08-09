// Mescla retorno recomendado (Prontuario) e próxima dose de vacina
// (Vacinacao) num único feed ordenado pro widget do dashboard — são duas
// fontes de dado diferentes, mas pra recepção é um lembrete só.
export interface ItemLembrete {
  tipo: "retorno" | "vacina"
  data: string // YYYY-MM-DD
  petId: string
  petNome: string
  tutorNome: string
  tutorTelefone: string | null
  detalhe?: string // nome da vacina, quando tipo === "vacina"
}

export function mesclarLembretes(itens: ItemLembrete[]): ItemLembrete[] {
  return [...itens].sort((a, b) => a.data.localeCompare(b.data) || a.petNome.localeCompare(b.petNome))
}
