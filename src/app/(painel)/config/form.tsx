"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { salvarConfig } from "@/actions/cadastros"
import { Btn, Campo, FormGrid, inputCls } from "@/components/ui"

export function ConfigForm({
  nome,
  telefone,
  endereco,
  pixChave,
  limiteFiado,
}: {
  nome: string
  telefone: string
  endereco: string
  pixChave: string
  limiteFiado: string
}) {
  const router = useRouter()
  const [erro, setErro] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function onSubmit(formData: FormData) {
    setErro(null)
    startTransition(async () => {
      try {
        await salvarConfig(formData)
        router.refresh()
      } catch (e) {
        setErro(e instanceof Error ? e.message : "Erro ao salvar")
      }
    })
  }

  return (
    <form action={onSubmit}>
      {erro && (
        <p className="mb-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          {erro}
        </p>
      )}
      <FormGrid>
        <Campo label="Nome da clínica*">
          <input name="nome" defaultValue={nome} required className={inputCls} />
        </Campo>
        <Campo label="Telefone/WhatsApp">
          <input name="telefone" defaultValue={telefone} className={inputCls} />
        </Campo>
        <Campo label="Endereço">
          <input name="endereco" defaultValue={endereco} className={inputCls} />
        </Campo>
        <Campo label="Chave PIX (pra cobrança de tutores)">
          <input
            name="pixChave"
            defaultValue={pixChave}
            placeholder="CPF, CNPJ, email, telefone ou chave aleatória"
            className={inputCls}
          />
        </Campo>
        <Campo label="Limite de fiado por tutor (R$)">
          <input type="number" step="10" name="limiteFiado" defaultValue={limiteFiado} className={inputCls} />
        </Campo>
        <div>
          <Btn disabled={pending}>{pending ? "Salvando..." : "Salvar"}</Btn>
        </div>
      </FormGrid>
    </form>
  )
}
