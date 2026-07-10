import { PawPrint } from "lucide-react"

/** Feedback instantâneo de navegação — sem isso, trocar de página no painel
 * mostra o conteúdo antigo "congelado" até a query do Server Component
 * resolver, sem nenhum sinal de que algo está carregando. */
export default function CarregandoPainel() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-ink-muted">
      <span className="flex h-10 w-10 animate-pulse items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white">
        <PawPrint size={20} strokeWidth={2} />
      </span>
      <p className="text-sm">Carregando...</p>
    </div>
  )
}
