import Link from "next/link"
import { PawPrint, SearchX } from "lucide-react"

/** 404 com a identidade visual do resto do app — sem isso, notFound() (usado
 * em /pets/[id], /tutores/[id], /extrato/[token], recibo, imprimir, e
 * qualquer URL que não bata com nenhuma rota) cai no 404 genérico do Next,
 * cinza e sem marca, quebrando a experiência pro tutor/vet que clicou num
 * link velho. */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gradient-to-b from-brand-50 to-canvas px-4 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm">
        <PawPrint size={26} strokeWidth={2} />
      </span>
      <div>
        <h1 className="mb-1 flex items-center justify-center gap-2 text-xl font-bold text-brand-800">
          <SearchX size={20} strokeWidth={2} />
          Página não encontrada
        </h1>
        <p className="text-sm text-ink-muted">
          O link pode estar desatualizado, ou o registro foi removido.
        </p>
      </div>
      <Link
        href="/dashboard"
        className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-700"
      >
        Ir pro painel
      </Link>
    </div>
  )
}
