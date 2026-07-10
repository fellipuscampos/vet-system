"use client"

import { useActionState } from "react"
import Link from "next/link"
import { PawPrint } from "lucide-react"
import { entrar } from "@/actions/auth"
import { inputCls, Badge } from "@/components/ui"

export default function LoginPage() {
  const [state, action, pending] = useActionState(entrar, undefined)

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-brand-50 to-canvas px-4">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 shadow-xl shadow-brand-900/5">
        <div className="mb-2 flex items-center justify-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm">
            <PawPrint size={20} strokeWidth={2} />
          </span>
          <span className="text-xl font-bold text-brand-800">Vet System</span>
        </div>
        <p className="mb-3 text-center text-sm text-ink-muted">
          Sistema de gestão pra clínica veterinária de bairro
        </p>
        <div className="mb-6 flex justify-center">
          <Badge tone="accent">Beta gratuito</Badge>
        </div>
        {state?.erro && (
          <p className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.erro}
          </p>
        )}
        <form action={action} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
            Email
            <input name="email" type="email" required className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
            Senha
            <input name="senha" type="password" required className={inputCls} />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50"
          >
            {pending ? "Entrando..." : "Entrar"}
          </button>
        </form>
        <p className="mt-4 text-center text-sm">
          <Link href="/cadastro" className="text-brand-600 underline">
            Cadastrar minha clínica
          </Link>
        </p>
      </div>
    </div>
  )
}
