/** Links wa.me clique-pra-enviar — cobrança/lembrete sem API paga (decisão de MVP). */

export function waLink(telefone: string | null | undefined, texto: string): string | null {
  if (!telefone) return null
  let digitos = telefone.replace(/\D/g, "")
  if (!digitos) return null
  if (!digitos.startsWith("55")) digitos = "55" + digitos
  return `https://wa.me/${digitos}?text=${encodeURIComponent(texto)}`
}
