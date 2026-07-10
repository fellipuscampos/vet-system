"use client"

import { useActionState } from "react"
import Link from "next/link"
import { PawPrint } from "lucide-react"
import { cadastrarClinica } from "@/actions/auth"
import { inputCls, Badge } from "@/components/ui"

export default function CadastroPage() {
  const [state, action, pending] = useActionState(cadastrarClinica, undefined)

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-brand-50 to-canvas px-4">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 shadow-xl shadow-brand-900/5">
        <div className="mb-2 flex items-center justify-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm">
            <PawPrint size={20} strokeWidth={2} />
          </span>
          <span className="text-xl font-bold text-brand-800">Vet System</span>
        </div>
        <div className="mb-6 mt-3 flex justify-center">
          <Badge tone="accent">Beta gratuito — sem cartão de crédito</Badge>
        </div>
        {state?.erro && (
          <p className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.erro}
          </p>
        )}
        <form action={action} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
            Nome da clínica
            <input name="nome" required className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
            Email
            <input name="email" type="email" required className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
            Senha (mín. 6 caracteres)
            <input name="senha" type="password" required minLength={6} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
            Telefone/WhatsApp
            <input name="telefone" placeholder="(11) 99999-9999" className={inputCls} />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50"
          >
            {pending ? "Criando..." : "Criar conta"}
          </button>
        </form>
        <p className="mt-4 text-center text-sm">
          <Link href="/login" className="text-brand-600 underline">
            Já tenho conta
          </Link>
        </p>
      </div>
    </div>
  )
}
