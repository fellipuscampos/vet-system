"use client"

import { AlertTriangle } from "lucide-react"

export default function ErroPainel({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-2xl border border-red-300 bg-red-50 p-6 text-center">
      <AlertTriangle className="mx-auto mb-2 text-red-600" size={28} strokeWidth={2} />
      <h1 className="mb-2 text-lg font-semibold text-red-800">
        Não deu pra completar essa ação
      </h1>
      <p className="mb-4 text-sm text-red-700">
        {error.message || "Aconteceu um erro inesperado. Verifique os dados e tente de novo."}
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
      >
        Tentar de novo
      </button>
    </div>
  )
}
