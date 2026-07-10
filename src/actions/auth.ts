"use server"

import bcrypt from "bcryptjs"
import { z } from "zod"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { signIn } from "@/lib/auth"
import { redirect } from "next/navigation"
import { AuthError } from "next-auth"

const cadastroSchema = z.object({
  nome: z.string().trim().min(1, "Nome é obrigatório"),
  email: z.string().trim().toLowerCase().email("Email inválido"),
  senha: z.string().min(6, "Senha precisa de pelo menos 6 caracteres"),
  telefone: z.string().trim().optional(),
})

export async function cadastrarClinica(
  _prev: { erro?: string } | undefined,
  formData: FormData
): Promise<{ erro?: string }> {
  const parsed = cadastroSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return { erro: parsed.error.issues[0].message }
  const { nome, email, senha, telefone } = parsed.data

  const existe = await prisma.clinica.findUnique({ where: { email } })
  if (existe) return { erro: "Já existe uma clínica com esse email." }

  try {
    await prisma.clinica.create({
      data: { nome, email, senhaHash: await bcrypt.hash(senha, 12), telefone },
    })
  } catch (e) {
    // corrida no @unique (duas submissões simultâneas do mesmo email) — só
    // esse caso vira mensagem amigável; qualquer outro erro (DB fora do ar
    // etc.) sobe pro error boundary em vez de mentir que o email já existe
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { erro: "Já existe uma clínica com esse email." }
    }
    throw e
  }
  await signIn("credentials", { email, senha, redirect: false })
  redirect("/dashboard")
}

export async function entrar(
  _prev: { erro?: string } | undefined,
  formData: FormData
): Promise<{ erro?: string }> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      senha: formData.get("senha"),
      redirect: false,
    })
  } catch (e) {
    if (e instanceof AuthError) return { erro: "Email ou senha inválidos." }
    throw e
  }
  redirect("/dashboard")
}
