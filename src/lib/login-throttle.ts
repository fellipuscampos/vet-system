/** Freio simples contra força bruta no login — em memória, por email tentado
 * (não por IP: mais direto pra proteger uma conta específica sendo atacada).
 * Depois de LIMITE_FALHAS erros seguidos, bloqueia por um tempo que dobra a
 * cada nova falha, até um teto.
 *
 * Em memória = reseta a cada deploy/restart e não é compartilhado entre
 * instâncias — aceitável aqui porque a arquitetura atual (SQLite num arquivo
 * só) já pressupõe processo único; não substitui rate-limit de borda
 * (Cloudflare/WAF) se a operação crescer pra múltiplas instâncias. */

interface Tentativas {
  falhas: number
  bloqueadoAte: number
}

const tentativasPorEmail = new Map<string, Tentativas>()

const LIMITE_FALHAS = 5
const BACKOFF_BASE_MS = 30_000
const BACKOFF_MAX_MS = 15 * 60_000

function chave(email: string): string {
  return email.toLowerCase().trim()
}

export function loginBloqueado(email: string, agora = Date.now()): boolean {
  const t = tentativasPorEmail.get(chave(email))
  return !!t && t.bloqueadoAte > agora
}

export function registrarFalhaLogin(email: string, agora = Date.now()): void {
  const k = chave(email)
  const t = tentativasPorEmail.get(k) ?? { falhas: 0, bloqueadoAte: 0 }
  t.falhas += 1
  if (t.falhas >= LIMITE_FALHAS) {
    const backoff = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** (t.falhas - LIMITE_FALHAS))
    t.bloqueadoAte = agora + backoff
  }
  tentativasPorEmail.set(k, t)
}

export function limparTentativasLogin(email: string): void {
  tentativasPorEmail.delete(chave(email))
}
